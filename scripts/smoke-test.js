const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:4173";

async function request(pathname, options) {
  const response = await fetch(`${BASE_URL}${pathname}`, options);
  const text = await response.text();
  return { response, text };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function run() {
  const home = await request("/");
  assert(home.response.status === 200, `GET / expected 200, got ${home.response.status}`);
  assert(home.text.includes("阅伴 AI"), "GET / should return the app HTML");

  const appJs = await request("/app.js");
  assert(appJs.response.status === 200, `GET /app.js expected 200, got ${appJs.response.status}`);
  assert(appJs.text.includes("DEEPSEEK_BASE_URL"), "app.js should include DeepSeek-only client config");

  const styles = await request("/styles.css");
  assert(styles.response.status === 200, `GET /styles.css expected 200, got ${styles.response.status}`);

  const jszip = await request("/assets/jszip.min.js");
  assert(jszip.response.status === 200, `GET /assets/jszip.min.js expected 200, got ${jszip.response.status}`);

  const env = await request("/.env");
  assert(env.response.status === 404, `GET /.env expected 404, got ${env.response.status}`);

  const serverJs = await request("/server.js");
  assert(serverJs.response.status === 404, `GET /server.js expected 404, got ${serverJs.response.status}`);

  console.log("Smoke tests passed.");
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
