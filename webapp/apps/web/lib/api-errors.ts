import { ApiError } from './api';

/** Turns any failed request into messages the shop owner can act on. */
export function errorMessages(err: unknown): string[] {
  if (err instanceof ApiError) {
    if (err.status === 401) return ['Sua sessão expirou. Entre novamente em /admin/login e repita.'];
    if (err.status === 413) return ['Arquivo grande demais (o máximo é 5 MB).'];
    if (err.status >= 500) return ['O servidor teve um problema. Tente novamente em instantes.'];
    return err.details.length ? err.details : [err.message];
  }
  // fetch() rejects with a TypeError when the server can't be reached.
  if (err instanceof TypeError) return ['Sem conexão com o servidor. Verifique a internet e tente de novo.'];
  return [err instanceof Error ? err.message : 'Algo deu errado. Tente novamente.'];
}
