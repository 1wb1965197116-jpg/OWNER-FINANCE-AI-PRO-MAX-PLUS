'use strict';
// This is the immutable app_users.id, not an email address or password.
function authorized(user,env=process.env){const id=env.OWNER_SEND_KEY;return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)&&!!user&&user.id===id}
const refusal='Sending is locked. OWNER_SEND_KEY must be configured with the correct owner account ID.';
module.exports={authorized,refusal};
