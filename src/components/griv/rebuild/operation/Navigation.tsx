import { Link } from '@tanstack/react-router';
export const OPERATION_SECTIONS = ['overview','setup','operations','team','reports'] as const;
export type OperationSection = typeof OPERATION_SECTIONS[number];
export function OperationNavigation({ operationId, active }: { operationId: string; active: string }) {
 return <nav aria-label="Operation sections" className="mb-7 flex gap-5 overflow-x-auto border-b">{OPERATION_SECTIONS.map(section => <Link key={section} to="/operations/$operationId" params={{operationId}} search={{section}} className={`shrink-0 border-b-2 px-1 py-3 text-sm capitalize ${active === section ? 'border-primary font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>{section}</Link>)}</nav>;
}
