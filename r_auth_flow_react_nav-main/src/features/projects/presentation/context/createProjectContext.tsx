import React, { createContext, useContext, useMemo, useState } from "react";

import { useDI } from "@/src/core/di/DIProvider";
import { TOKENS } from "@/src/core/di/tokens";
import { useAuth } from "@/src/features/auth/presentation/context/authContext";
import { NewProject, Project } from "../../domain/entities/Project";
import { ProjectUseCases } from "../../domain/use-cases/ProjectUseCases";

const emptyDraft: NewProject = {
  icono: "leaf",
  nombre: "",
  descripcion: "",
  sobre: "",
  etiquetas: [],
  etapa: "",
  problema: "",
  objetivo: "",
  alcance: "",
  roles: [],
  enlaces: [],
};

type CreateProjectContextType = {
  draft: NewProject;
  update: (patch: Partial<NewProject>) => void;
  create: () => Promise<Project | null>;
  saving: boolean;
  error: string | null;
};

const CreateProjectContext = createContext<CreateProjectContextType | undefined>(undefined);

export function CreateProjectProvider({ children }: { children: React.ReactNode }) {
  const di = useDI();
  // [INYECCION] Obtiene ProjectUseCases del contenedor DI
  const projectUseCases = useMemo(() => di.resolve<ProjectUseCases>(TOKENS.ProjectUseCases), [di]);
  const { profile } = useAuth();
  const [draft, setDraft] = useState<NewProject>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<NewProject>) => setDraft((current) => ({ ...current, ...patch }));

  // [RIESGO] Si falla devuelve null y deja el error en estado; tras crear no limpia el borrador
  // [LLAMADA API] Crea el proyecto en Roble con el borrador compartido entre pasos del asistente
  const create = async () => {
    setError(null);
    setSaving(true);
    try {
      return await projectUseCases.createProject(draft, profile.nombreCompleto);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo crear el proyecto");
      return null;
    } finally {
      setSaving(false);
    }
  };

  // [FLUJO] Estado del borrador compartido por todas las pantallas de creación
  return (
    <CreateProjectContext.Provider value={{ draft, update, create, saving, error }}>
      {children}
    </CreateProjectContext.Provider>
  );
}

export function useCreateProject() {
  const ctx = useContext(CreateProjectContext);
  if (!ctx) throw new Error("useCreateProject must be used inside CreateProjectProvider");
  return ctx;
}
