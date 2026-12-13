import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  GitMerge,
  Link2,
  Replace,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  decodeWorkspaceShareHash,
  encodeWorkspaceShareHash,
  exportWorkspaceBackup,
  importWorkspaceBackup,
  mergeWorkspaces,
  type MergeSections,
} from '../storage/labStorage';
import type { UmlLabWorkspace } from '../types/uml';

interface TeamCollaborationModalProps {
  open: boolean;
  onClose: () => void;
  workspace: UmlLabWorkspace;
  incomingWorkspace: UmlLabWorkspace | null;
  onSetIncoming: (ws: UmlLabWorkspace | null) => void;
  onApplyWorkspace: (next: UmlLabWorkspace, message: string) => void;
}

function defaultSectionsForIncoming(incoming: UmlLabWorkspace): MergeSections {
  return {
    identification: false,
    requirements: incoming.requirements.length > 0,
    useCaseLab:
      incoming.useCaseLab.actors.length > 0 ||
      incoming.useCaseLab.useCases.length > 0 ||
      incoming.useCaseLab.relationships.length > 0,
    mvpScope:
      incoming.mvpScope.skills.length > 0 ||
      Boolean(incoming.mvpScope.expectedOutcome.trim()) ||
      Boolean(incoming.mvpScope.simplifiedCriteriaNote.trim()),
    classLab:
      incoming.classLab.classes.length > 0 || incoming.classLab.relationships.length > 0,
    sequenceLab:
      incoming.sequenceLab.participants.length > 0 ||
      incoming.sequenceLab.messages.length > 0 ||
      Boolean(incoming.sequenceLab.featureName.trim()),
  };
}

export const TeamCollaborationModal: React.FC<TeamCollaborationModalProps> = ({
  open,
  onClose,
  workspace,
  incomingWorkspace,
  onSetIncoming,
  onApplyWorkspace,
}) => {
  const [copied, setCopied] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [error, setError] = useState('');
  const [sections, setSections] = useState<MergeSections>({
    identification: false,
    requirements: true,
    useCaseLab: true,
    mvpScope: true,
    classLab: true,
    sequenceLab: true,
  });

  useEffect(() => {
    if (incomingWorkspace) {
      setSections(defaultSectionsForIncoming(incomingWorkspace));
      setError('');
    }
  }, [incomingWorkspace]);

  if (!open) return null;

  const handleCopyShareLink = async () => {
    setError('');
    try {
      const hash = await encodeWorkspaceShareHash(workspace);
      const url = new URL(window.location.href);
      url.hash = hash;
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setError('Não foi possível copiar o link. Use a opção Baixar Arquivo (.json).');
    }
  };

  const handleDownloadJson = () => {
    setError('');
    const content = exportWorkspaceBackup(workspace);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const reg = workspace.identification.registration || 'equipe';
    a.href = url;
    a.download = `uml-lab-${reg.toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = importWorkspaceBackup(String(reader.result || ''));
        onSetIncoming(parsed);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Arquivo inválido.');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleLoadLink = async () => {
    const raw = linkInput.trim();
    if (!raw) return;
    setError('');
    try {
      const decoded = await decodeWorkspaceShareHash(raw);
      if (!decoded) {
        setError('Link inválido. Cole o link completo gerado pelo botão "Copiar Link da Equipe".');
        return;
      }
      setLinkInput('');
      onSetIncoming(decoded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ler o link informado.');
    }
  };

  const handleMerge = () => {
    if (!incomingWorkspace) return;
    const merged = mergeWorkspaces(workspace, incomingWorkspace, sections);
    onApplyWorkspace(merged, 'Dados da equipe mesclados com sucesso!');
    onSetIncoming(null);
    onClose();
  };

  const handleReplace = () => {
    if (!incomingWorkspace) return;
    onApplyWorkspace(
      { ...incomingWorkspace, updatedAt: new Date().toISOString() },
      'Dados substituídos pelo conteúdo compartilhado.',
    );
    onSetIncoming(null);
    onClose();
  };

  const handleCancelIncoming = () => {
    onSetIncoming(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Colaboração em Equipe"
    >
      <div className="w-full max-w-xl rounded-md border border-[#E2E8F0] bg-white shadow-xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#9E1B22]" />
            <h3 className="text-sm font-bold text-[#0F172A]">
              {incomingWorkspace
                ? 'Dados recebidos de integrante da equipe'
                : 'Trabalho em Equipe (Compartilhar e Mesclar)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={incomingWorkspace ? handleCancelIncoming : onClose}
            className="rounded p-1 text-[#64748B] hover:bg-slate-200 hover:text-[#0F172A]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          {incomingWorkspace ? (
            <div className="space-y-4">
              <p className="text-xs text-[#334155] leading-relaxed">
                Você recebeu o trabalho de{' '}
                <strong>{incomingWorkspace.identification.teamName || 'outro integrante'}</strong>.
                Escolha abaixo quais partes deseja <strong>mesclar</strong> com o que já está no seu navegador:
              </p>

              {/* Resumo do conteúdo recebido */}
              <div className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.useCaseLab)}
                      onChange={(e) => setSections((s) => ({ ...s, useCaseLab: e.target.checked }))}
                      className="accent-[#9E1B22]"
                    />
                    LAB 01 · Casos de Uso
                  </span>
                  <span className="text-[#64748B]">
                    {incomingWorkspace.useCaseLab.actors.length} atores,{' '}
                    {incomingWorkspace.useCaseLab.useCases.length} casos
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.mvpScope)}
                      onChange={(e) => setSections((s) => ({ ...s, mvpScope: e.target.checked }))}
                      className="accent-[#9E1B22]"
                    />
                    MVP · Priorização e Escopo
                  </span>
                  <span className="text-[#64748B]">
                    {incomingWorkspace.mvpScope.skills.length} itens / critérios
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.classLab)}
                      onChange={(e) => setSections((s) => ({ ...s, classLab: e.target.checked }))}
                      className="accent-[#9E1B22]"
                    />
                    LAB 02 · Diagrama de Classes
                  </span>
                  <span className="text-[#64748B]">
                    {incomingWorkspace.classLab.classes.length} classes,{' '}
                    {incomingWorkspace.classLab.relationships.length} relações
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.sequenceLab)}
                      onChange={(e) => setSections((s) => ({ ...s, sequenceLab: e.target.checked }))}
                      className="accent-[#9E1B22]"
                    />
                    LAB 03 · Diagrama de Sequência
                  </span>
                  <span className="text-[#64748B]">
                    {incomingWorkspace.sequenceLab.participants.length} participantes,{' '}
                    {incomingWorkspace.sequenceLab.messages.length} mensagens
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.requirements)}
                      onChange={(e) => setSections((s) => ({ ...s, requirements: e.target.checked }))}
                      className="accent-[#9E1B22]"
                    />
                    Requisitos (RF / RNF)
                  </span>
                  <span className="text-[#64748B]">
                    {incomingWorkspace.requirements.length} requisitos
                  </span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={Boolean(sections.identification)}
                      onChange={(e) =>
                        setSections((s) => ({ ...s, identification: e.target.checked }))
                      }
                      className="accent-[#9E1B22]"
                    />
                    00 · Identificação e Contexto
                  </span>
                  <span className="text-[#64748B]">Descrição / problema</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={handleCancelIncoming}
                  className="rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                >
                  Ignorar
                </button>
                <button
                  type="button"
                  onClick={handleReplace}
                  className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                >
                  <Replace className="h-3.5 w-3.5" />
                  Substituir Tudo
                </button>
                <button
                  type="button"
                  onClick={handleMerge}
                  className="inline-flex items-center gap-1.5 rounded bg-[#9E1B22] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#7E1218]"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  Mesclar com meu trabalho
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-[#334155] leading-relaxed">
                <strong>Como dividir o trabalho em equipe:</strong> Os diagramas são salvos localmente
                no navegador de cada integrante. Para juntar tudo no relatório PDF final, cada pessoa
                faz a sua parte e envia o <strong>Link da Equipe</strong> ou o{' '}
                <strong>Arquivo JSON</strong> para quem for consolidar o PDF clicar em{' '}
                <strong>Mesclar</strong>.
              </div>

              {/* Enviar minha parte */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                  1. Enviar minha parte para a equipe
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="inline-flex items-center gap-1.5 rounded bg-[#9E1B22] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7E1218]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Link copiado! Envie no grupo' : 'Copiar Link da Equipe'}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar Arquivo (.json)
                  </button>
                </div>
              </div>

              {/* Receber parte de um colega */}
              <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0]">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                  2. Juntar parte de outro integrante
                </h4>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="Cole aqui o link enviado por um colega..."
                    className="flex-1 rounded border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs focus:border-[#9E1B22] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLoadLink()}
                    disabled={!linkInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Carregar Link
                  </button>
                </div>

                <div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    Importar / Mesclar Arquivo (.json)
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
