import { test, expect, withSettings } from './test-lib.js';
import { SeasonEvaluator } from '../pages/document/season-evaluator.js';
import { SaintEvaluator } from '../pages/document/saint-evaluator.js';
import { Occasions } from '../data/occasions.js';

// Every test calls SeasonEvaluator.exec(), the same entry point documents use.
// Through it, the tests also check the parts it relies on: saint-evaluator.js (saints),
// occasions.js (feast dates) and datetime.js (Coptic dates).

// the evaluator calls these through globals (reflection), same as main.js does
window.SeasonEvaluator = SeasonEvaluator;
window.SaintEvaluator = SaintEvaluator;

// Runs a season expression on a date, the same way a document does:
// <Season id="expression"> ... </Season>
function season(expression, date) {
	const xml = new DOMParser().parseFromString('<Document><Season/></Document>', 'text/xml');
	const element = xml.querySelector('Season');
	element.setAttribute('id', expression);
	return SeasonEvaluator.exec(element, date);
}

// A fixed calendar day. Month is 1-12 here (JS Date uses 0-11).
// Use this only when the test needs a weekday, not a feast date.
function on(year, month, day) {
	return new Date(year, month - 1, day);
}

// The same day as `date`, at a given clock time.
function atTime(date, hours, minutes) {
	const copy = new Date(date);
	copy.setHours(hours, minutes, 0, 0);
	return copy;
}

// Feast dates come from Occasions, because they change every year.
// Each test says what it checks (with a real date) and "Why": the mistake it catches.

// ---------- Weekdays ----------
// A weekday season is true when the chosen day is that day of the week.
// The Coptic day of the month does not matter.
// Weekday numbers: Sunday 0, Monday 1, Tuesday 2, Wednesday 3, Thursday 4, Friday 5, Saturday 6.

test('Wednesdays is true on a Wednesday', () => {
	// Wed 9 Dec 2026 = Hathor 30
	// Why: the old code compared the day of the month (30) with Wednesday (3). 30 == 3 is false, so a real Wednesday was "not Wednesday".
	expect(season('Wednesdays', on(2026, 12, 9))).toBe(true);
});

test('Wednesdays is false on the 3rd of a Coptic month that is not a Wednesday', () => {
	// Thu 12 Nov 2026 = Hathor 3. The 3rd of the month is not "Wednesday".
	// Why: the old code compared 3 (day of the month) with 3 (Wednesday), so it called this Thursday a Wednesday.
	expect(season('Wednesdays', on(2026, 11, 12))).toBe(false);
});

test('Weekdays (Mon-Fri) is true on a Monday', () => {
	// Mon 7 Dec 2026 = Hathor 28
	// Why: Weekdays checks Monday (1) to Friday (5). The old code checked 28 against 1-5, found no match, and said false.
	expect(season('Weekdays', on(2026, 12, 7))).toBe(true);
});

test('WeekdayFastingDays is true on a normal Friday', () => {
	// Wednesdays and Fridays are fasting days when there is no major feast.
	// Fri 11 Dec 2026 = Koiahk 2, no major feast.
	// Why: the old code read 2 (day of the month) as Tuesday (2), and Tuesday is not a fasting day.
	expect(season('WeekdayFastingDays', on(2026, 12, 11))).toBe(true);
});

// ---------- Annunciation ----------
// Annunciation is true on its day (Paremhotep 29, 7 Apr), whatever the
// "non-customary prayers" setting is. It is false on other days.

test('Annunciation is true on the Annunciation day', () => {
	// Why: the old code returned !'false' for Annunciation. Non-empty text counts as true, so this gave false,
	// and the Annunciation prayers never showed, even on 7 Apr.
	withSettings({ nonCustomaryPrayers: 'false' }, () => {
		expect(season('Annunciation', Occasions.ANNUNCIATION)).toBe(true);
	});
});

test('Annunciation is true on the Annunciation day when non-customary prayers are on', () => {
	// Why: the same old line with the setting on: !'true' is also false. The setting must not hide the feast itself.
	withSettings({ nonCustomaryPrayers: 'true' }, () => {
		expect(season('Annunciation', Occasions.ANNUNCIATION)).toBe(true);
	});
});

test('Annunciation is false on a normal day', () => {
	// Why: after the fix Annunciation is no longer always false, so check that it is still false on other days (10 Apr).
	withSettings({ nonCustomaryPrayers: 'false' }, () => {
		expect(season('Annunciation', Occasions.ANNUNCIATION.addDays(3))).toBe(false);
	});
});

// ---------- Groups ----------
// A group (a parent in data/seasons.js) is true when any of its children is true.
// Example: Theophany is inside Feasts > FeastsOfTheLordPeriods > MajorFeastsOfTheLord,
// so on Theophany all three groups are true.

test('Feasts is true on Theophany', () => {
	// Why: a control. Feasts already worked before the fix, so it shows how the other groups should behave.
	expect(season('Feasts', Occasions.THEOPHANY)).toBe(true);
});

test('FeastsOfTheLordPeriods is true on Theophany', () => {
	// Why: the function found Theophany in the group but had no `return`, so it gave undefined instead of true.
	expect(season('FeastsOfTheLordPeriods', Occasions.THEOPHANY)).toBe(true);
});

test('MajorFeastsOfTheLord is true on Theophany', () => {
	// Why: there was no isMajorFeastsOfTheLord function, so documents that use this group (like the Nativity liturgy) crashed.
	expect(season('MajorFeastsOfTheLord', Occasions.THEOPHANY)).toBe(true);
});

test('MajorFeastsOfTheLordPeriods is true on Theophany', () => {
	// Theophany is inside MajorFeastsOfTheLordPeriods > MajorFeastsOfTheLord.
	// Why: there was no isMajorFeastsOfTheLordPeriods function -> crash, same as MajorFeastsOfTheLord.
	expect(season('MajorFeastsOfTheLordPeriods', Occasions.THEOPHANY)).toBe(true);
});

test('MinorFeastsOfTheLord is true on Circumcision', () => {
	// Circumcision (Tobe 6, 14 Jan) is a child of MinorFeastsOfTheLord.
	// Why: same missing `return` as FeastsOfTheLordPeriods -> undefined.
	expect(season('MinorFeastsOfTheLord', Occasions.CIRCUMCISION)).toBe(true);
});

test('!MinorFeastsOfTheLord is false on Circumcision', () => {
	// A block marked "not on minor feasts" must be hidden on Circumcision.
	// Why: with the missing `return`, the group gave undefined, and !undefined is true, so the block showed when it should not.
	expect(season('!MinorFeastsOfTheLord', Occasions.CIRCUMCISION)).toBe(false);
});

// ---------- Whole day ----------
// A season is true for the whole day, from 00:00 to 23:59. The clock time must not change the result.

test('Nativity is true for the whole Nativity day', () => {
	// 7 Jan at 00:00 and at 23:59
	// Why: feast dates kept the clock time when the page loaded (say 10:15), so the Nativity range was
	// "7 Jan 10:15 to 7 Jan 10:15". Only that exact minute matched: Nativity never showed in practice.
	expect(season('Nativity', atTime(Occasions.NATIVITY_CELEBRATE, 0, 0))).toBe(true);
	expect(season('Nativity', atTime(Occasions.NATIVITY_CELEBRATE, 23, 59))).toBe(true);
});

test('NativityFast is true at 00:00 on its first day', () => {
	// The Nativity Fast starts on Hathor 16 (25 Nov).
	// Why: the range started at "25 Nov 10:15" (page load time), so 00:00 on 25 Nov was before the start.
	expect(season('NativityFast', atTime(Occasions.NATIVITY_FAST_BEGIN, 0, 0))).toBe(true);
});

// ---------- Moving feasts (counted from Easter) ----------
// Controls: these worked before the fix. They check that the fix did not break dates counted from Easter.

test('Resurrection is true on the Resurrection day', () => {
	expect(season('Resurrection', Occasions.RESURRECTION)).toBe(true);
});

test('NOT operator: !Resurrection is false on the Resurrection day', () => {
	expect(season('!Resurrection', Occasions.RESURRECTION)).toBe(false);
});

test('JonahFast is true on its 2nd day', () => {
	// Jonah's Fast is 3 days (Mon-Wed), 2 weeks before the Great Fast.
	expect(season('JonahFast', Occasions.JONAH_FAST_BEGIN.addDays(1))).toBe(true);
});

test("JonahFast is false on Jonah's Passover (the day after the fast)", () => {
	expect(season('JonahFast', Occasions.JONAH_PASSOVER)).toBe(false);
});

// ---------- Coptic date ranges ----------
// "Month.day-Month.day" is true when the chosen day is inside the range.
// Controls: these worked before the fix. They check that the fix did not break date ranges.

test('Koiahk.1-Koiahk.30 is true on Koiahk 13', () => {
	expect(season('Koiahk.1-Koiahk.30', Occasions.KOIAHK_13)).toBe(true);
});

test('Koiahk.1-Koiahk.30 is false on Hathor 29 (the month before)', () => {
	expect(season('Koiahk.1-Koiahk.30', Occasions.HATHOR_29)).toBe(false);
});

// ---------- Other days ----------

test('GreatFast.1 is true on the first day of the Great Fast', () => {
	// GreatFast.N means "day N of the Great Fast". Day 1 is the Monday it starts.
	// Why: day N adds N - 1 days to the start. For day 1 that is 0, and the old check (!0 is true) threw it away.
	expect(season('GreatFast.1', Occasions.GREAT_FAST_BEGIN)).toBe(true);
});

test('CopticNewYear is true on Thoout 1', () => {
	// Thoout 1 = 11 Sep 2026
	// Why: the code checked a NEW_YEAR date that did not exist, so the Coptic New Year was never true.
	expect(season('CopticNewYear', Date.fromCoptic(1, 1))).toBe(true);
});

test('CopticNewYearPeriod is true on Thoout 5', () => {
	// The New Year period runs from Thoout 1 to the day before the Feast of the Cross (Thoout 17).
	// Thoout 5 = 15 Sep 2026. Why: same missing NEW_YEAR date, so the period was never true.
	expect(season('CopticNewYearPeriod', Date.fromCoptic(1, 5))).toBe(true);
});

test('ArchangelMichael is true on the 12th of a Coptic month', () => {
	// Archangel Michael is commemorated on the 12th of every Coptic month. Sat 21 Nov 2026 = Hathor 12.
	// Why: the old code checked the GREGORIAN day: 21 == 12 is false.
	expect(season('ArchangelMichael:Feast', on(2026, 11, 21))).toBe(true);
});

test('StMary is true on the 21st of a Coptic month', () => {
	// St. Mary is commemorated on the 21st of every Coptic month. Mon 30 Nov 2026 = Hathor 21.
	// Why: the old code checked the GREGORIAN day: 30 == 21 is false.
	expect(season('StMary:All', on(2026, 11, 30))).toBe(true);
});

test('5thSundayOfFirstSixMonths is true on a Sunday that is Paope 29', () => {
	// A "5th Sunday" is a Sunday on the 29th or 30th of a Coptic month. Sun 8 Nov 2026 = Paope 29 (month 2).
	// Why: the old code used the GREGORIAN day (8), and 8 > 28 is false.
	expect(season('5thSundayOfFirstSixMonths', on(2026, 11, 8))).toBe(true);
});

test('5thSundayOfLastSixMonths is true on a Sunday that is Pashons 29', () => {
	// Sun 6 Jun 2027 = Pashons 29 (month 9, so one of the last six months: 7-12).
	// Why: the old code used the GREGORIAN day (6), and 6 > 28 is false.
	expect(season('5thSundayOfLastSixMonths', on(2027, 6, 6))).toBe(true);
});

// ---------- Full expression ----------

test('Weekdays ^ !Feasts is true on a normal Wednesday', () => {
	// "Monday to Friday, and not a feast". Wed 9 Dec 2026 = Hathor 30, no feast.
	// Why: checks a full rule like the documents use. The old code said Weekdays = false (30 is not 1-5), so false AND ... = false.
	expect(season('Weekdays ^ !Feasts', on(2026, 12, 9))).toBe(true);
});
