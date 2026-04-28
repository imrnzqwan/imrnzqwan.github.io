# picoCTF JAuth

web

![image.png](image.png)

## Overview

This challenge demonstrates a JWT misconfiguration: accepting tokens with `alg: none` (no signature). By changing the JWT payload from `role: user` to `role: admin`, we bypass authorization and access admin-only content.

---

## Steps

### 1) Log in

- Launch the instance.
- Log in using the credentials provided by the challenge.

### 2) Extract the JWT from cookies

- Open browser Developer Tools.
- Navigate to **Application/Storage → Cookies**.
- Find the auth cookie that contains a JWT (format: `header.payload.signature`).
- Copy the token.

### 3) Decode the token

- Paste the token into [https://jwt.io/](https://jwt.io/)
- In the payload, note the claim:
    - `"role": "user"`

### 4) Forge an admin token ("alg: none")

Edit the JWT:

![image.png](image%201.png)

**Header**

```json
{
  "typ": "JWT",
  "alg": "none"
}
```

**Payload** (change role)

```json
{
  "auth": "...",
  "agent": "...",
  "role": "admin",
  "iat": "..."
}
```

- Re-encode the JWT.
- With `alg: none`, the signature is empty (the token often ends with a trailing dot).

### 5) Replace the cookie with the forged JWT

- Overwrite the JWT cookie value with your forged token.
- Save/apply the change.

### 6) Refresh and capture the flag

- Refresh the page.
- The application now treats you as an admin and reveals the flag:

```
picoCTF{succ3ss_@u7h3nt1c@710n_bc6d9041}
```

---

## Why this works (brief)

JWT integrity depends on signature verification. If the server accepts `alg: none`, it may skip verification and trust attacker-controlled claims like `role: admin`.