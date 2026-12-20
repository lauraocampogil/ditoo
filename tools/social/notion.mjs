// Minimal Notion API client for the "Ditoo — Social Studio" Posts database.
const API = 'https://api.notion.com/v1';
export const POSTS_DB = process.env.NOTION_POSTS_DB || '43c0de1a863281038e90f817cc8e5c27';

async function call(method, path, body) {
	const token = process.env.NOTION_TOKEN;
	if (!token) throw new Error('Set NOTION_TOKEN (Notion integration with access to "Ditoo — Social Studio")');
	for (let attempt = 0; attempt < 4; attempt++) {
		const res = await fetch(API + path, {
			method,
			headers: { authorization: `Bearer ${token}`, 'notion-version': '2022-06-28', 'content-type': 'application/json' },
			body: body ? JSON.stringify(body) : undefined
		});
		if (res.status === 429) { await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); continue; }
		const json = await res.json();
		if (!res.ok) throw new Error(`Notion ${res.status}: ${json.message}`);
		return json;
	}
	throw new Error('Notion rate limit');
}

export async function queryPosts(filter) {
	const out = [];
	let cursor;
	do {
		const r = await call('POST', `/databases/${POSTS_DB}/query`, { filter, page_size: 100, start_cursor: cursor });
		out.push(...r.results);
		cursor = r.has_more ? r.next_cursor : undefined;
	} while (cursor);
	return out;
}

// Laura's own photos / videos for @playditoo (Ditoo — Social Studio → Clips)
export const CLIPS_DB = process.env.NOTION_CLIPS_DB || '43c0de1a8632818598bbf4ce4c8e4eb9';
export async function nextClip() {
	const r = await call('POST', `/databases/${CLIPS_DB}/query`, {
		filter: { property: 'Usado', checkbox: { equals: false } }, sorts: [{ timestamp: 'created_time', direction: 'ascending' }], page_size: 20
	});
	for (const page of r.results) {
		const f = page.properties.Archivo?.files?.[0];
		const url = f?.file?.url ?? f?.external?.url;
		if (url) return { id: page.id, url, name: f.name ?? 'clip', lugar: page.properties.Lugar?.select?.name ?? null, text: (page.properties['Texto (opcional)']?.rich_text ?? []).map((t) => t.plain_text).join('') };
	}
	return null;
}
export const markClipUsed = (id) => call('PATCH', `/pages/${id}`, { properties: { Usado: { checkbox: true } } });

export const createPost = (properties) => call('POST', '/pages', { parent: { database_id: POSTS_DB }, properties });
export const updatePost = (id, properties) => call('PATCH', `/pages/${id}`, { properties });

// ---- property helpers ----
const chunks = (s) => (s.match(/[\s\S]{1,1900}/g) ?? ['']).map((c) => ({ type: 'text', text: { content: c } }));
export const P = {
	title: (s) => ({ title: chunks(s) }),
	text: (s) => ({ rich_text: s ? chunks(s) : [] }),
	select: (s) => ({ select: s ? { name: s } : null }),
	multi: (a) => ({ multi_select: a.map((name) => ({ name })) }),
	status: (s) => ({ status: { name: s } }),
	date: (iso) => ({ date: { start: iso } }),
	url: (s) => ({ url: s || null })
};
export const read = {
	text: (p) => (p?.rich_text ?? p?.title ?? []).map((t) => t.plain_text).join(''),
	select: (p) => p?.select?.name ?? null,
	multi: (p) => (p?.multi_select ?? []).map((o) => o.name),
	status: (p) => p?.status?.name ?? null,
	date: (p) => p?.date?.start ?? null
};
