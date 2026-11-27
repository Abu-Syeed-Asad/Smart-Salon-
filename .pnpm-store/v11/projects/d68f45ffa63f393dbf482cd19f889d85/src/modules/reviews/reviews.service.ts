import { check, db, hashBookingToken, tx } from "../../shared/core.js";
import type * as validation from "./reviews.schema.js";

export async function createReview(
  b: validation.CreateReviewBodyInput,
  id: string,
  accessToken: string | undefined,
) {
  const result = await tx(async (t) => {
    const x = await t.ticket.findUniqueOrThrow({
      where: { id: id },
      include: { booking: true },
    });
    check(
      x.booking.tokenHash === hashBookingToken(accessToken),
      "Forbidden",
      403,
    );
    check(x.status === "COMPLETED", "Review requires completed service", 409);
    return t.review.create({ data: { ticketId: x.id, ...b } });
  });
  return result;
}
export async function listReviews(
  page: validation.ListReviewsPageInput,
  id: string,
) {
  const where = { ticket: { cutterId: id } };
  const [summary, items] = await Promise.all([
    db.review.aggregate({ where, _avg: { rating: true }, _count: true }),
    db.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * 20,
      take: 20,
      select: { id: true, rating: true, comment: true, createdAt: true },
    }),
  ]);
  return {
    average: summary._avg.rating,
    count: summary._count,
    page,
    items,
  };
}
