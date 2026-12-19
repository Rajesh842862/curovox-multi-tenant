/**
 * Remembers which active client each authenticated session selected for live
 * monitoring. A Super Admin reset is tied to a client that the same session
 * actually selected, so the reset endpoint never trusts an arbitrary client id
 * supplied by the browser. Client Users do not need an entry because their
 * scope is derived from the session identity.
 */
export class MonitoringSelectionStore {
	private readonly bySession = new Map<string, Set<number>>();

	add(sessionId: string, clientId: number): void {
		let clients = this.bySession.get(sessionId);
		if (!clients) {
			clients = new Set();
			this.bySession.set(sessionId, clients);
		}
		clients.add(clientId);
	}

	remove(sessionId: string, clientId: number): void {
		const clients = this.bySession.get(sessionId);
		if (!clients) return;
		clients.delete(clientId);
		if (clients.size === 0) this.bySession.delete(sessionId);
	}

	clear(sessionId: string): void {
		this.bySession.delete(sessionId);
	}

	has(sessionId: string, clientId: number): boolean {
		return this.bySession.get(sessionId)?.has(clientId) ?? false;
	}

	clientIds(sessionId: string): number[] {
		return [...(this.bySession.get(sessionId) ?? [])];
	}
}
