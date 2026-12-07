import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { usuariosApi } from "../../services/api";
import type { PerfilUsuario, Usuario } from "../../types/api";
import { Modal } from "../ui/Modal";
import { PgErrorAlert } from "../ui/PgErrorAlert";

interface UsuarioModalProps {
  open: boolean;
  usuario: Usuario | null;
  onClose: () => void;
  onSaved: (saved: Usuario) => void;
}

export function UsuarioModal({
  open,
  usuario,
  onClose,
  onSaved,
}: UsuarioModalProps) {
  const isEditing = Boolean(usuario);
  const [nome, setNome] = useState("");
  const [matricula, setMatricula] = useState("");
  const [email, setEmail] = useState("");
  const [perfil, setPerfil] = useState<PerfilUsuario>("monitor");
  const [senhaInicial, setSenhaInicial] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [ativo, setAtivo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowPassword(false);
    if (usuario) {
      setNome(usuario.nome);
      setMatricula(usuario.matricula);
      setEmail(usuario.email);
      setPerfil(usuario.perfil);
      setAtivo(usuario.ativo);
      setSenhaInicial("");
    } else {
      setNome("");
      setMatricula("");
      setEmail("");
      setPerfil("monitor");
      setAtivo(true);
      setSenhaInicial("");
    }
  }, [open, usuario]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = usuario
        ? await usuariosApi.update(usuario.id, {
            nome: nome.trim(),
            matricula: matricula.trim(),
            email: email.trim().toLowerCase(),
            perfil,
            ativo,
          })
        : await usuariosApi.create({
            nome: nome.trim(),
            matricula: matricula.trim(),
            email: email.trim().toLowerCase(),
            perfil,
            senhaInicial,
          });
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
      title={isEditing ? `Editar Usuário — ${usuario?.nome}` : "Cadastrar Novo Usuário"}
      subtitle="Sincronizado automaticamente com o Supabase Auth e validado por unicidade (23505) no PostgreSQL."
      size="md"
    >
      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="user-nome"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nome completo <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <input
            id="user-nome"
            name="nome"
            type="text"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Profa. Mariana Costa"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="user-matricula"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Matrícula / SIAPE <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              id="user-matricula"
              name="matricula"
              type="text"
              required
              minLength={3}
              maxLength={20}
              autoCapitalize="none"
              spellCheck={false}
              value={matricula}
              onChange={(e) => setMatricula(e.target.value)}
              placeholder="202400012345"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="user-perfil"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Perfil <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <select
              id="user-perfil"
              name="perfil"
              value={perfil}
              onChange={(e) => setPerfil(e.target.value as PerfilUsuario)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="professor">Professor (auto-confirmada)</option>
              <option value="tecnico">Técnico (administrador)</option>
              <option value="monitor">Monitor (pendente de aprovação)</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="user-email"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            E-mail institucional <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <input
            id="user-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@siglab.ufs.br"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {!isEditing && (
          <div>
            <label
              htmlFor="user-password"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Senha inicial <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="user-password"
                name="senhaInicial"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={senhaInicial}
                onChange={(e) => setSenhaInicial(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              A conta é confirmada imediatamente no Supabase Auth (pronta para login).
            </p>
          </div>
        )}

        {isEditing && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
            <input
              type="checkbox"
              checked={ativo}
              onChange={(e) => setAtivo(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0F3D73]"
            />
            <div>
              <span className="block text-sm font-medium text-slate-900 dark:text-white">
                Usuário ativo
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Desativar bloqueia login no Supabase Auth preservando o histórico de reservas.
              </span>
            </div>
          </label>
        )}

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
            {isEditing ? "Salvar alterações" : "Criar usuário"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
