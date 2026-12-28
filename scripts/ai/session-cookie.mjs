// Prints the Cookie header of a signed-in session: the AI routes need one.
// Usage: node --env-file-if-exists=.env scripts/ai/session-cookie.mjs <base-url>
// Signs in as DEFAULT_ADMIN_EMAIL / DEFAULT_ADMIN_PASSWORD, the account `db:seed:admin` creates.
const [baseUrl] = process.argv.slice(2)
const { DEFAULT_ADMIN_EMAIL: email, DEFAULT_ADMIN_PASSWORD: password } = process.env

if (!email || !password) {
  console.error('[smoke-ai] set DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD to sign in')
  process.exit(1)
}

const response = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: baseUrl },
  body: JSON.stringify({ email, password }),
})
if (!response.ok) {
  console.error(`[smoke-ai] sign-in failed with status: ${response.status}`)
  process.exit(1)
}

console.log(
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; '),
)
