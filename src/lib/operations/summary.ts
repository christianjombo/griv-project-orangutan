import { useEffect, useState } from 'react';
import { browserServeRepository } from '@/lib/serve/repository';
import { browserRetailRepository } from '@/lib/retail/repository';
import type { AccountOperation } from '@/lib/account/workspace';
import { operationReadiness } from './readiness';
import { operationFacts } from './metrics';
export function useOperationSummaries(operations: AccountOperation[]) {
  const [revision, setRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    const update = () => setRevision(r => r + 1);
    window.addEventListener('storage', update);
    window.addEventListener('griv:operation-changed', update);
    return () => { window.removeEventListener('storage', update); window.removeEventListener('griv:operation-changed', update); };
  }, []);
  void revision;
  const now = new Date();
  return operations.map(op => {
    const serve = hydrated ? browserServeRepository.load(op.id) : null;
    const retail = hydrated ? browserRetailRepository.load(op.id) : null;
    return { op, serve, retail, facts: operationFacts(op.id, serve, retail, now), ...operationReadiness(op, serve, retail) };
  });
}
