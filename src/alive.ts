/** Falso na cópia que sobra na aba quando a extensão é recarregada ou atualizada com o jogo aberto. */
export const alive = () => !!chrome.runtime?.id;
export const store = (data: Record<string, unknown>) => { if (alive()) void chrome.storage.local.set(data); };
