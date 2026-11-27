import { Router } from "express";
import * as controller from "./reviews.controller.js";
import * as validation from "./reviews.validation.js";
export const reviews = Router();
reviews.post(
  "/tickets/:id/review",
  validation.createReviewValidation,
  controller.createReview,
);
reviews.get(
  "/cutters/:id/reviews",
  validation.listReviewsValidation,
  controller.listReviews,
);
