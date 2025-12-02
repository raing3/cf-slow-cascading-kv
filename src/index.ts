type KvEntry = {
	nextKv: string | null;
};

type LoadedKvEntry = {
	key: string;
	entry: KvEntry;
	getTimeMs: number;
}

const ONE_HOUR_IN_SECONDS = 3600;

const createKvKey = (index: number): string => {
	return `kva_${index}`;
};

const populateKv = async (kv: KVNamespace): Promise<Response> => {
	const promises: Array<Promise<unknown>> = [];
	const numKvEntries = 10;

	for (let i = 1; i <= numKvEntries; i++) {
		const kvEntry: KvEntry = {
			nextKv: i === numKvEntries ? null : createKvKey(i + 1),
		};

		promises.push(kv.put(createKvKey(i), JSON.stringify(kvEntry)));
	}

	await Promise.all(promises);
	return Response.json({ message: 'KV entries created.' });
};

const queryKv = async (request: Request, kv: KVNamespace): Promise<Response> => {
	const kvEntries: Array<LoadedKvEntry> = [];
	let nextKvKey: string | null = createKvKey(1);

	do {
		const start = performance.now();
		const kvEntry = await kv.get(nextKvKey, { type: 'json', cacheTtl: ONE_HOUR_IN_SECONDS }) as KvEntry | null;
		const end = performance.now();

		if (!kvEntry) {
			return Response.json({ message: 'KV entries do not exist, request /setup first.' }, { status: 400 });
		}

		kvEntries.push({ key: nextKvKey, entry: kvEntry, getTimeMs: end - start });
		nextKvKey = kvEntry.nextKv;
	} while (nextKvKey);

	return Response.json({
		currentTime: new Date().toISOString(),
		colo: request.cf?.colo,
		rayId: request.headers.get('cf-ray'),
		kvEntries
	});
};

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		const path = url.pathname.replace(/\/+$/, '');

		switch (path) {
			case '/setup':
				return populateKv(env.KV);
			case '/query':
				return queryKv(request, env.KV);
		}

		return Response.json({ message: 'Not found' }, { status: 404 });
	},
} satisfies ExportedHandler<Env>;
