require("dotenv").config(); const k = process.env.PRIVATE_KEY; const body = k.slice(2); console.log("is-hex:", /^[0-9a-fA-F]+$/.test(body)); console.log("body-len:", body.length);
