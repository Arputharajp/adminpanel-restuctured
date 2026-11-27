const bcrypt = require("bcryptjs");

(async () => {
  const password = "0001";

  const hash = await bcrypt.hash(password, 10);

  console.log("Password:", password);
  console.log("Hash:", hash);
})();
