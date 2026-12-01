import { Building2, FolderTree, Landmark, Layers, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { useLiveMode } from "@/lib/live-mode";
import { useAccounts } from "@/lib/demo/accounts";
import { ledgerStore } from "@/lib/demo/ledger";
import { businessStore } from "@/lib/demo/settings/business";
import { formatMoney, type Currency } from "@/lib/money";
import {
  OPERATION_TYPE_LABELS,
  PRODUCT_LABELS,
  RESOURCE_KIND_LABELS,
  type Business,
  type Resource,
  type Zone,
} from "@/lib/hierarchy/model";
import { simHierarchyRepository, type HierarchyRepository } from "@/lib/hierarchy/repository";
import { summarizeLegalEntityLedger } from "@/lib/hierarchy/scope";
import { Callout, Row, Section, SettingsPage, SettingsTabs, useTab } from "../ui";

const TABS = ["hierarchy", "legal", "accounts"] as const;

function Tag({ children, tone = "neutral" }: { children: string; tone?: "neutral" | "primary" | "warning" }) {
  const cls =
    tone === "primary"
      ? "bg-primary/10 text-primary"
      : tone === "warning"
        ? "bg-warning/20 text-warning-foreground"
        : "bg-muted text-muted-foreground";
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

function ZoneBranch({ zone, allZones, resources, depth = 0 }: { zone: Zone; allZones: readonly Zone[]; resources: readonly Resource[]; depth?: number }) {
  const children = allZones.filter((z) => z.parentZoneId === zone.id);
  const zoneRes = resources.filter((r) => r.zoneId === zone.id);
  return (
    <div className={depth > 0 ? "mt-1.5 border-l pl-3" : "mt-1.5"}>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-medium text-foreground">{zone.name}</span>
        <Tag>{zone.kind === "vip" ? "VIP zone" : zone.kind}</Tag>
        {zoneRes.map((r) => (
          <span key={r.id} className="rounded border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground">
            {RESOURCE_KIND_LABELS[r.kind]}: {r.name}
          </span>
        ))}
      </div>
      {children.map((child) => (
        <ZoneBranch key={child.id} zone={child} allZones={allZones} resources={resources} depth={depth + 1} />
      ))}
    </div>
  );
}

function BusinessCard({ business, repo, orgName }: { business: Business; repo: HierarchyRepository; orgName?: string }) {
  const locations = repo.locationsOf(business.id);
  const legalLinks = repo.legalEntitiesOf(business.id);
  const usages = repo.accountUsagesOf({ businessId: business.id });
  const isDefault = business.id === repo.defaultBusinessId();

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">{business.name}</h3>
            {isDefault && <Tag tone="primary">Default active business</Tag>}
            {business.fictional && <Tag tone="warning">Fictional demo</Tag>}
            {orgName ? <Tag>{orgName}</Tag> : <Tag>Standalone (no Organization)</Tag>}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            ID: <span className="font-mono">{business.id}</span> · Currency: {business.defaultCurrency} · {business.country}
            {legalLinks.length > 0
              ? ` · Legal entity: ${legalLinks.map((l) => l.entity.legalName).join(", ")}`
              : " · Legal registration incomplete"}
          </p>
        </div>
        <div className="text-right text-xs text-muted-foreground tnum">
          {locations.length} {locations.length === 1 ? "location" : "locations"} · {usages.length} {usages.length === 1 ? "account link" : "account links"}
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {locations.map((loc) => {
          const ops = repo.operationsOf({ locationId: loc.id });
          return (
            <div key={loc.id} className="rounded-lg border bg-muted/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{loc.name}</span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">{loc.id}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {loc.address}, {loc.city === loc.state ? loc.city : `${loc.city}, ${loc.state}`}
                </span>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {ops.map((op) => {
                  const enablements = repo.productEnablementsOf(op.id);
                  const opZones = repo.zonesOf({ operationId: op.id });
                  const rootZones = opZones.filter((z) => z.parentZoneId === null);
                  const opResources = repo.resourcesOf({ operationId: op.id });
                  const unzonedRes = opResources.filter((r) => r.zoneId === null);
                  return (
                    <div key={op.id} className="rounded-lg border bg-background p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <Layers className="h-3.5 w-3.5 text-primary" />
                          <span className="text-sm font-semibold">{op.name}</span>
                        </div>
                        <Tag>{OPERATION_TYPE_LABELS[op.operationType]}</Tag>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {enablements.map((pe) => (
                          <Tag key={pe.id} tone={pe.role === "primary" ? "primary" : "neutral"}>
                            {`${PRODUCT_LABELS[pe.product]} (${pe.role})`}
                          </Tag>
                        ))}
                      </div>
                      {enablements.some((pe) => pe.integrationNote) && (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {enablements.map((pe) => pe.integrationNote).filter(Boolean).join(" ")}
                        </p>
                      )}
                      {rootZones.length > 0 && (
                        <div className="mt-3 border-t pt-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Zones &amp; stations</p>
                          {rootZones.map((z) => (
                            <ZoneBranch key={z.id} zone={z} allZones={opZones} resources={opResources} />
                          ))}
                        </div>
                      )}
                      {unzonedRes.length > 0 && (
                        <div className="mt-3 border-t pt-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Resources</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {unzonedRes.map((r) => (
                              <span key={r.id} className="rounded border bg-muted/40 px-2 py-0.5 text-xs">
                                <span className="text-muted-foreground">{RESOURCE_KIND_LABELS[r.kind]}:</span> {r.name}
                                {r.code ? <span className="ml-1 font-mono text-[11px] text-muted-foreground">({r.code})</span> : null}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BusinessStructurePage() {
  const live = useLiveMode();
  // Subscribe to businessStore so edits on Business Profile reflect live in the Nova LegalEntity view.
  businessStore.use();
  const accounts = useAccounts();
  const ledger = ledgerStore.use();
  const [tab, setTab] = useTab(TABS, "hierarchy");

  const env = live ? "live" : "test";
  const repo = simHierarchyRepository(env);
  const orgs = repo.listOrganizations();
  const standaloneBusinesses = repo.listBusinesses({ organizationId: null });
  const allBusinesses = repo.listBusinesses();
  const legalEntities = repo.listLegalEntities();

  return (
    <SettingsPage slug="business-structure" wide>
      <Callout tone="info">
        <span className="font-semibold">Read-only domain preview ({live ? "Simulated Live" : "Simulated Test"}).</span>{" "}
        Inspects Griv’s canonical hierarchy (Organization → Business → Location → Operations → Zones / Stations) without
        changing active Nova Retail workflows. Demo businesses marked <span className="font-medium">Fictional demo</span> have
        no invented legal identities or financial records; browser scoping is a preview, not backend authorization.
      </Callout>

      <SettingsTabs
        className="mt-6"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "hierarchy", label: "Hierarchy tree", count: allBusinesses.length },
          { id: "legal", label: "Legal entities", count: legalEntities.length },
          { id: "accounts", label: "Financial ownership & usage", count: accounts.length },
        ]}
      />

      {tab === "hierarchy" && (
        <>
          <Section
            title="Standalone businesses (no Organization)"
            description="Organizations are optional. Single-business merchants operate directly under a Business."
          >
            <div className="space-y-4">
              {standaloneBusinesses.map((biz) => (
                <BusinessCard key={biz.id} business={biz} repo={repo} />
              ))}
            </div>
          </Section>

          {orgs.map((org) => {
            const members = repo.listBusinesses({ organizationId: org.id });
            return (
              <Section
                key={org.id}
                title={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <FolderTree className="h-4 w-4 text-primary" />
                    {org.name}
                    {org.fictional && <Tag tone="warning">Fictional organization</Tag>}
                  </span>
                }
                description={org.notes ?? "Optional grouping of related businesses. Does not hold funds or legal ownership."}
              >
                <div className="space-y-4">
                  {members.map((biz) => (
                    <BusinessCard key={biz.id} business={biz} repo={repo} orgName={org.name} />
                  ))}
                </div>
              </Section>
            );
          })}
        </>
      )}

      {tab === "legal" && (
        <Section
          title="Legal entities & business relationships"
          description="Legal entities are distinct from Organizations and Businesses. Nova Retail’s record projects read-only from Business Profile; fictional businesses do not invent legal IDs."
        >
          <div className="space-y-3">
            {allBusinesses.map((biz) => {
              const links = repo.legalEntitiesOf(biz.id);
              return (
                <div key={biz.id} className="rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Landmark className="h-4 w-4 text-primary" />
                      <span className="font-semibold">{biz.name}</span>
                      {biz.fictional && <Tag tone="warning">Fictional demo</Tag>}
                    </div>
                    <Tag tone={links.length > 0 ? "primary" : "neutral"}>
                      {links.length > 0 ? `${links.length} linked legal entity` : "Legal registration incomplete"}
                    </Tag>
                  </div>
                  {links.length > 0 ? (
                    <div className="mt-3 divide-y">
                      {links.map(({ relationship, entity }) => (
                        <div key={relationship.id}>
                          <Row label="Legal name" hint={entity.source === "business_profile_compat" ? "Projected from Business Profile" : undefined}>
                            <span className="font-medium">{entity.legalName}</span> ({entity.entityType})
                          </Row>
                          <Row label="Registration">
                            {entity.regNumber ?? "—"} · {entity.regAuthority ?? "—"} · TIN: <span className="font-mono">{entity.tin ?? "—"}</span>
                          </Row>
                          <Row label="Relationship">
                            Role: <span className="capitalize font-medium">{relationship.role}</span> · {relationship.primary ? "Primary legal link" : "Secondary link"}
                          </Row>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">
                      No legal entity or registration number has been provided or invented for this fictional business.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {tab === "accounts" && (
        <>
          <Section
            title="Account holder vs authorized business usage"
            description="Every balance account is held by a Legal Entity. Business usage records define permitted purposes separately from ownership and transaction attribution."
          >
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Account</th>
                    <th className="px-4 py-2.5 font-medium">Available</th>
                    <th className="px-4 py-2.5 font-medium">Account holder (Legal Entity)</th>
                    <th className="px-4 py-2.5 font-medium">Authorized business usage</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {accounts.map((acc) => {
                    const holder = repo.accountHolder(acc.id);
                    const usages = repo.accountUsagesOf({ accountId: acc.id });
                    return (
                      <tr key={acc.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 font-medium">
                            <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                            {acc.name}
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">{acc.id} · {acc.walletId}</div>
                        </td>
                        <td className="px-4 py-3 tnum font-medium">{formatMoney(acc.available, acc.currency)}</td>
                        <td className="px-4 py-3">
                          {holder ? (
                            <>
                              <div className="font-medium">{holder.holder.legalName}</div>
                              <div className="font-mono text-xs text-muted-foreground">{holder.holder.regNumber}</div>
                            </>
                          ) : (
                            <span className="text-muted-foreground">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {usages.map((u) => {
                            const biz = repo.getBusiness(u.businessId);
                            return (
                              <div key={u.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="font-medium">{biz?.name ?? u.businessId}</span>
                                {u.purposes.map((p) => <Tag key={p}>{p}</Tag>)}
                              </div>
                            );
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>

          <Section
            title="Legal-entity accounting context (resolved & unresolved attribution)"
            description="Ledger entries without an explicit business or operation origin stay unresolved rather than guessed, and remain included in their legal entity’s financial totals."
          >
            {legalEntities.map((le) => {
              const summary = summarizeLegalEntityLedger(ledger, le.id, repo);
              const currencies = Object.keys(summary.byCurrency) as Currency[];
              return (
                <div key={le.id} className="rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div className="flex items-center gap-2 font-semibold">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      {le.legalName}
                    </div>
                    <div className="text-xs text-muted-foreground tnum">
                      {summary.totalCount.toLocaleString()} ledger rows · {summary.resolvedCount.toLocaleString()} explicitly mapped · {summary.unresolvedCount.toLocaleString()} unresolved (included in totals)
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {currencies.map((cur) => {
                      const row = summary.byCurrency[cur]!;
                      return (
                        <div key={cur} className="rounded-lg border bg-muted/25 p-3">
                          <div className="text-xs font-semibold text-muted-foreground">{cur} total ({row.totalCount.toLocaleString()})</div>
                          <div className="mt-1 text-base font-semibold tnum">{formatMoney(row.totalAmount, cur)}</div>
                          <div className="mt-1.5 space-y-0.5 text-xs text-muted-foreground tnum">
                            <div>Mapped: {row.resolvedCount.toLocaleString()} ({formatMoney(row.resolvedAmount, cur)})</div>
                            <div>Unresolved: {row.unresolvedCount.toLocaleString()} ({formatMoney(row.unresolvedAmount, cur)})</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </Section>
        </>
      )}
    </SettingsPage>
  );
}