import test from "node:test";
import assert from "node:assert/strict";
import { parseBookingSchedule } from "../src/lib/booking.ts";

test("rejects invalid calendar dates, invalid hours and past appointments", () => {
  assert.throws(
    () => parseBookingSchedule("2027-02-30", "14:00", 0),
    /valid date/,
  );
  assert.throws(
    () => parseBookingSchedule("2027-05-01", "24:00", 0),
    /valid date/,
  );
  assert.throws(
    () => parseBookingSchedule("2020-01-01", "14:00", Date.now()),
    /future/,
  );
  assert.throws(() => parseBookingSchedule("01/01/2027", "14:00", 0), /YYYY/);
});
test("converts valid local appointment into ISO timestamp", () => {
  const date = new Date(2027, 0, 15, 15, 30);
  assert.equal(
    parseBookingSchedule("2027-01-15", "15:30", 0),
    date.toISOString(),
  );
});
