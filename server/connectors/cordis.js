import { apiCache, fetchWithTimeout } from '../utils/cache.js';

const CORDIS_SEARCH_URL = 'https://cordis.europa.eu/search';

export async function searchCordisPartners({ query = 'artificial intelligence', country = '', limit = 12 } = {}) {
  const cleanQuery = (query || 'digital').trim().replace(/['"]/g, '');
  const cleanCountry = (country || '').trim().toUpperCase();
  const cacheKey = `cordis:${cleanQuery}:${cleanCountry}:${limit}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  let qExpr = `contenttype='project' AND '${cleanQuery}'`;
  if (cleanCountry) {
    qExpr += ` AND /project/relations/associations/organization/address/country='${cleanCountry}'`;
  }

  const params = new URLSearchParams({
    q: qExpr,
    p: '1',
    num: String(Math.min(Math.max(limit, 6), 20)),
    format: 'json',
  });

  const res = await fetchWithTimeout(
    `${CORDIS_SEARCH_URL}?${params.toString()}`,
    { headers: { Accept: 'application/json' } },
    12000
  );

  if (!res.ok) {
    throw new Error(`CORDIS HTTP ${res.status}`);
  }

  const data = await res.json();
  const hits = data?.content?.hits || [];
  const total = data?.content?.header?.total || hits.length;

  const projects = [];
  const orgMap = new Map();

  for (const hit of hits) {
    const src = hit.source || {};
    const assocs = src.relations?.associations || [];
    const participants = [];

    for (const a of assocs) {
      if (a.contenttype !== 'organization') continue;
      const orgId = String(a.id || a.rcn || a.legalName || '');
      const addr = a.address || {};
      const role = String(a.type || a.role || '').toLowerCase().includes('coord')
        ? 'coordinator'
        : 'participant';

      const participant = {
        id: orgId,
        legalName: a.legalName || a.shortName || 'Organización',
        shortName: a.shortName || '',
        country: addr.country || 'no disponible',
        city: addr.city || 'no disponible',
        activityType: a.activityType || 'no disponible',
        organizationUrl: a.organizationUrl || null,
        role,
        ecContribution: a.ecContribution ? Number(a.ecContribution) : null,
      };
      participants.push(participant);

      if (orgId) {
        const existing = orgMap.get(orgId) || {
          ...participant,
          projectCount: 0,
          coordinatorCount: 0,
          totalEcContribution: 0,
          projects: [],
        };
        existing.projectCount += 1;
        if (role === 'coordinator') existing.coordinatorCount += 1;
        if (participant.ecContribution) existing.totalEcContribution += participant.ecContribution;
        existing.projects.push({
          id: src.id,
          acronym: src.acronym || src.id,
          title: src.title || '',
          url: `https://cordis.europa.eu/project/id/${src.id}`,
        });
        orgMap.set(orgId, existing);
      }
    }

    projects.push({
      id: src.id,
      rcn: src.rcn,
      acronym: src.acronym || `CORDIS-${src.id}`,
      title: src.title || 'Sin título',
      teaser: src.teaser || (src.objective ? src.objective.slice(0, 280) : ''),
      objective: src.objective || '',
      status: src.status || 'no disponible',
      startDate: src.startDate || null,
      endDate: src.endDate || null,
      totalCost: src.totalCost ? Number(src.totalCost) : null,
      ecMaxContribution: src.ecMaxContribution ? Number(src.ecMaxContribution) : null,
      url: `https://cordis.europa.eu/project/id/${src.id}`,
      participantCount: participants.length,
      participants: participants.slice(0, 12),
    });
  }

  const organizations = Array.from(orgMap.values()).sort(
    (a, b) => b.projectCount - a.projectCount || b.coordinatorCount - a.coordinatorCount
  );

  const result = {
    source: 'cordis',
    query: cleanQuery,
    totalAvailable: total,
    projects,
    organizations: organizations.slice(0, 40),
  };

  apiCache.set(cacheKey, result, 15 * 60 * 1000);
  return result;
}
