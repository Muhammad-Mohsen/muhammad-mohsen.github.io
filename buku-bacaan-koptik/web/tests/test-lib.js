// Tiny test runner. No dependencies. Open tests/index.html through a local server.

const tests = [];

export function test(name, fn) {
	tests.push({ name, fn });
}

export function expect(actual) {
	return {
		toBe(expected) {
			if (actual !== expected) {
				throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
			}
		},
	};
}

// sets localStorage keys for one test, then puts the old values back
export function withSettings(settings, fn) {
	const old = {};
	for (const key in settings) {
		old[key] = localStorage.getItem(key);
		localStorage.setItem(key, settings[key]);
	}
	try {
		return fn();
	} finally {
		for (const key in old) {
			if (old[key] === null) localStorage.removeItem(key);
			else localStorage.setItem(key, old[key]);
		}
	}
}

export async function run() {
	const results = document.getElementById('results');
	let passed = 0;

	for (const t of tests) {
		const row = document.createElement('div');
		try {
			await t.fn();
			passed++;
			row.className = 'pass';
			row.textContent = `PASS  ${t.name}`;
		} catch (e) {
			row.className = 'fail';
			row.innerHTML = `FAIL  ${t.name}<pre></pre>`;
			row.querySelector('pre').textContent = e.message;
			console.error(t.name, e);
		}
		results.appendChild(row);
	}

	const failed = tests.length - passed;
	const summary = document.getElementById('summary');
	summary.className = failed ? 'fail' : 'pass';
	summary.textContent = `${passed} passed, ${failed} failed`;
}
