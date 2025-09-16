import * as auth from '$lib/server/auth';
import { fail, redirect } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import type { Actions, PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { pageVisit } from '$lib/server/db/schema';
import { sql, count } from 'drizzle-orm';

export const load: PageServerLoad = async () => {
	const user = requireLogin()

	const totalVisits = await db.select({
		count: count(pageVisit.id)
	}).from(pageVisit);

	const uniqueVisitors = await db.select({
		count: sql`count(distinct ${pageVisit.ipAddress})`
	}).from(pageVisit);


	return {
		user,
		totalVisits: totalVisits[0].count,
		uniqueVisitors: uniqueVisitors[0].count
	};
};

export const actions: Actions = {
	logout: async (event) => {
		if (!event.locals.session) {
			return fail(401);
		}
		await auth.invalidateSession(event.locals.session.id);
		auth.deleteSessionTokenCookie(event);

		return redirect(302, '/admin/login');
	},
};

function requireLogin() {
  const { locals } = getRequestEvent();

  if (!locals.user) {
    return redirect(302, "/admin/login");
  }

  return locals.user;
}