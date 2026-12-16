import { supabase } from '../supabase';

export type Handler = (type: string, payload: any) => void;

export interface Transport {
	send(type: string, payload: unknown): void;
	close(): void;
}

/** Realtime broadcast channel on Supabase (no database needed). */
export function supabaseTransport(code: string, onMessage: Handler): Transport {
	const queue: [string, unknown][] = [];
	let ready = false;
	const channel = supabase.channel(`ditoo-room-${code}`, { config: { broadcast: { self: false } } });
	channel.on('broadcast', { event: '*' }, (msg) => onMessage(msg.event, msg.payload));
	channel.subscribe((status) => {
		if (status === 'SUBSCRIBED') {
			ready = true;
			for (const [type, payload] of queue.splice(0)) channel.send({ type: 'broadcast', event: type, payload });
		}
	});
	return {
		send(type, payload) {
			if (!ready) queue.push([type, payload]);
			else channel.send({ type: 'broadcast', event: type, payload });
		},
		close() {
			supabase.removeChannel(channel);
		}
	};
}

/** Same-browser rooms (several tabs), used for testing with ?local=1. */
export function localTransport(code: string, onMessage: Handler): Transport {
	const bc = new BroadcastChannel(`ditoo-room-${code}`);
	bc.onmessage = (e) => onMessage(e.data.type, e.data.payload);
	return {
		send: (type, payload) => bc.postMessage({ type, payload }),
		close: () => bc.close()
	};
}
