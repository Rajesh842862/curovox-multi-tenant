export interface EventIdentity {
	room: string;
	floor: string;
	tower: string;
	location: string;
	placeType: string;
	device_type: string;
}

/**
 * Identifies the physical call source consistently across live state,
 * reconnect snapshots, and historical report pairing.
 */
export const eventIdentity = (event: EventIdentity): string => JSON.stringify([
	event.room,
	event.floor,
	event.tower,
	event.location,
	event.placeType,
	event.device_type.toLowerCase(),
]);
