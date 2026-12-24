export function requireReviewable(
  booking: { userId: string; status?: string | null } | null,
  userId: string,
  alreadyReviewed: boolean,
  rating: number,
  comment: string,
) {
  if (!booking || booking.userId !== userId || booking.status !== "COMPLETED")
    throw new Error("Only your completed bookings can be reviewed.");
  if (alreadyReviewed) throw new Error("You already reviewed this booking.");
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    comment.length > 2000
  )
    throw new Error("Choose 1–5 stars and a comment up to 2,000 characters.");
}
export function normalizeTestApplication(input: {
  businessName: string;
  serviceArea: string;
  legalName: string;
  cnic: string;
}) {
  const businessName = input.businessName.trim(),
    serviceArea = input.serviceArea.trim(),
    CNICNAME = input.legalName.trim(),
    CNICNumber = input.cnic.replace(/[-\s]/g, "");
  if (
    !businessName ||
    businessName.length > 100 ||
    !serviceArea ||
    serviceArea.length > 200 ||
    !CNICNAME ||
    CNICNAME.length > 100 ||
    !/^\d{13}$/.test(CNICNumber)
  )
    throw new Error(
      "Enter business and service details and a valid 13-digit test identity number.",
    );
  return { businessName, serviceArea, CNICNAME, CNICNumber };
}
export function supportMessage(complaint: string) {
  const body = complaint.trim();
  if (body.length < 10 || body.length > 5000)
    throw new Error("Describe your issue in 10–5,000 characters.");
  return body;
}
export function assertPhoto(mimeType: string, size: number) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(mimeType) ||
    size <= 0 ||
    size > 8 * 1024 * 1024
  )
    throw new Error("Choose a JPG, PNG or WebP image up to 8 MB.");
}
