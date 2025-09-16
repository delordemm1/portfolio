import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import * as auth from '$lib/server/auth';
import { db } from '$lib/server/db';
import { pageVisit } from '$lib/server/db/schema';
import { and, eq, gte } from 'drizzle-orm';

const handleAuth: Handle = async ({ event, resolve }) => {
	const sessionToken = event.cookies.get(auth.sessionCookieName);

	if (!sessionToken) {
		event.locals.user = null;
		event.locals.session = null;
		return resolve(event);
	}

	const { session, user } = await auth.validateSessionToken(sessionToken);

	if (session) {
		auth.setSessionTokenCookie(event, sessionToken, session.expiresAt);
	} else {
		auth.deleteSessionTokenCookie(event);
	}

	event.locals.user = user;
	event.locals.session = session;
	return resolve(event);
};

const handleVisits: Handle = async ({ event, resolve }) => {
	const ipAddress = event.getClientAddress();
	const path = event.url.pathname;

	// Don't log admin routes
	if (path.startsWith('/admin')) {
		return resolve(event);
	}

	const twentyFourHoursAgo = new Date();
	twentyFourHoursAgo.setDate(twentyFourHoursAgo.getDate() - 1);

	const existingVisit = await db.query.pageVisit.findFirst({
		where: and(
			eq(pageVisit.ipAddress, ipAddress),
			eq(pageVisit.path, path),
			gte(pageVisit.createdAt, twentyFourHoursAgo)
		)
	});

	if (!existingVisit) {
		await db.insert(pageVisit).values({
			ipAddress,
			path,
			createdAt: new Date()
		});
	}

	return resolve(event);
};

export const handle: Handle = sequence(handleAuth, handleVisits);
