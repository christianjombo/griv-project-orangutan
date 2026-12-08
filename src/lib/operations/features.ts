export const BUSINESS_FEATURES = [
 { id:'Catalog Management', label:'Catalog management', group:'included', products:['serve','retail'], summary:'Maintain the catalog and prices used by your operational tools.', setup:'Add products or menu items in operation Setup.' },
 { id:'Basic Inventory', label:'Basic inventory', group:'included', products:['serve','retail'], summary:'Track allocated stock and recorded movements.', setup:'Configure starting stock and stock consumption rules.' },
 { id:'Workforce Management', label:'Core workforce management', group:'included', products:['serve','retail'], summary:'Invite people and assign operation-scoped responsibilities.', setup:'Invite employees when you need them; the owner can operate alone.' },
 { id:'Operational Reports', label:'Core operational reporting', group:'included', products:['serve','retail'], summary:'Report on recorded sales, inventory and reconciliation.', setup:'Reports populate from recorded activity, not sample transactions.' },
 { id:'Checkout & Orders', label:'Checkout & order management', group:'included', products:['serve','retail'], summary:'Run existing Serve and Retail daily workflows.', setup:'Finish the relevant catalog, service and register setup.' },
 { id:'Shared Inventory', label:'Shared inventory', group:'optional', products:['serve','retail'], summary:'Coordinate allocated stock across authorized operations.', setup:'Define stock ownership, explicit allocations and recorded transfers. Co-location does not grant stock access.' },
 { id:'Bulk Payouts', label:'Bulk Payouts', group:'restricted', products:['serve','retail'], summary:'Request eligibility for team and supplier payout batches.', setup:'Funding-source review and a separate authorized approver are required. Live payout execution is not connected.' },
 { id:'API Access', label:'API Access', group:'restricted', products:['serve','retail'], summary:'Request integration capabilities with purpose-specific scopes.', setup:'Request individual scopes in Developer platform. No credentials are issued here.' },
] as const;
export function featureCategory(id:string) { return BUSINESS_FEATURES.find(f=>f.id===id)?.group ?? 'restricted'; }
