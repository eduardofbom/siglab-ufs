import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { laboratoriosApi } from "../../services/api";
import type { Laboratorio, TipoLaboratorio } from "../../types/api";
import { Modal } from "../ui/Modal";
import { PgErrorAlert } from "../ui/PgErrorAlert";

interface LaboratorioModalProps {
  open: boolean;
  laboratorio: Laboratorio | null;
  onClose: () => void;
  onSaved: (saved: Laboratorio) => void;
}

export function LaboratorioModal({
  open,
  laboratorio,
  onClose,
  onSaved,
}: LaboratorioModalProps) {
  const isEditing = Boolean(laboratorio);
  const [nome, setNome] = useState("");
  const [capacidade, setCapacidade] = useState("30");
  const [tipo, setTipo] = useState<TipoLaboratorio>("informatica");
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (laboratorio) {
      setNome(laboratorio.nome);
      setCapacidade(String(laboratorio.capacidade));
      setTipo(laboratorio.tipo);
      setAtivo(laboratorio.ativo);
    } else {
      setNome("");
      setCapacidade("30");
      setTipo("informatica");
      setAtivo(true);
    }
  }, [open, laboratorio]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const payload = {
        nome: nome.trim(),
        capacidade: Number(capacidade),
        tipo,
        ativo,
      };
      const saved = laboratorio
        ? await laboratoriosApi.update(laboratorio.id, payload)
        : await laboratoriosApi.create(payload);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Editar Laboratório ${laboratorio?.nome}` : "Novo Laboratório"}
      subtitle="Laboratórios inativos (em manutenção) são bloqueados automaticamente por trigger no PostgreSQL."
      size="md"
    >
      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      <form id="lab-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="lab-nome"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nome / Código <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <input
            id="lab-nome"
            name="nome"
            type="text"
            required
            minLength={2}
            maxLength={50}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: D4, Redes, Robótica"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="lab-tipo"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Tipo <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <select
              id="lab-tipo"
              name="tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoLaboratorio)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="informatica">Informática</option>
              <option value="hardware">Hardware</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="lab-capacidade"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Capacidade (lugares) <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              id="lab-capacidade"
              name="capacidade"
              type="number"
              required
              min={1}
              max={200}
              value={capacidade}
              onChange={(e) => setCapacidade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
          <input
            type="checkbox"
            checked={ativo}
            onChange={(e) => setAtivo(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#0F3D73]"
          />
          <div>
            <span className="block text-sm font-medium text-slate-900 dark:text-white">
              Laboratório ativo para agendamentos
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Desmarque para colocar em manutenção e bloquear novas reservas.
            </span>
          </div>
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0B2545] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? "Salvar alterações" : "Cadastrar laboratório"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
