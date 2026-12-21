/**
 * Remembers which active client each authenticated session selected for live
 * monitoring. A Super Admin reset is tied to a client that the same session
 * actually selected, so the reset endpoint never trusts an arbitrary client id
 * supplied by the browser. Client Users do not need an entry because their
 * scope is derived from the session identity.
 */
export class MonitoringSelectionStore {
	private readonly bySession = new Map<string, Map<string, number>>();

	add(sessionId: string, tabId: string, clientId: number): void {
		let tabs = this.bySession.get(sessionId);
		if (!tabs) {
			tabs = new Map();
			this.bySession.set(sessionId, tabs);
		}
		tabs.set(tabId, clientId);
	}

	remove(sessionId: string, tabId: string): void {
		const tabs = this.bySession.get(sessionId);
		if (!tabs) return;
		tabs.delete(tabId);
		if (tabs.size === 0) this.bySession.delete(sessionId);
	}

	clear(sessionId: string): void {
		this.bySession.delete(sessionId);
	}

	has(sessionId: string, tabId: string, clientId: number): boolean {
		return this.bySession.get(sessionId)?.get(tabId) === clientId;
	}

	clientIds(sessionId: string): number[] {
		return [...new Set(this.bySession.get(sessionId)?.values() ?? [])];
	}
}
