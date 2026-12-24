# Adult profile unlock options

OSphere currently verifies a 4–12 digit household PIN on the TV. The launcher works with its own local profile settings when Local Control is closed. LG Home, input switching outside the launcher, and streaming accounts have separate parental controls.

| Method | What the adult does | What it needs |
| --- | --- | --- |
| Authenticator app (TOTP) | Scan an enrollment QR code once. Enter the six-digit code from the phone when unlocking the TV. | A compatible app such as Google Authenticator or Microsoft Authenticator and an accurate TV clock. No Internet or running Local Control during unlock. |
| Paired phone approval | Scan a one-time QR code on the TV and approve with Face ID, Touch ID, or Android device authentication. | An enrolled phone, a way for the TV to receive the signed approval, and a recovery option if the phone is unavailable. A native companion and a local relay are one design. |
| Passkey on the phone | Approve a prompt on an OSphere phone page with the device’s passkey. | A secure browser origin and a trusted way to relay the result to the TV. Validate this flow on mobile browsers and the CX separately. |
| SMS verification | Receive a text and enter its code on the TV. | Internet, an SMS provider and phone number handling. SIM changes and delivery failures need recovery handling. |

A TOTP pilot has the fewest dependencies. An adult should enable it after entering the current PIN, scan the enrollment QR in private, and confirm a real code before saving. The TV needs the shared secret to verify codes while offline. Keep it out of previews, logs, and exported backups. Prevent immediate replay of an accepted time step and bound guessing attempts. Keep the PIN as a fallback for lost phones and clock issues. [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238.html) · [NIST OTP guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#otp)

For phone approval, the QR should carry a short-lived, single-use challenge for the specific TV and Adult profile. Pair the phone with the TV through an existing Adult unlock, let multiple guardians enroll their own phones, and let an adult revoke each phone separately. Use the phone's device authentication to authorize a private-key signature. Put the phone-facing approval service on a separate interface if a relay is used. The Local Control administration API stays loopback-only. A QR code by itself establishes a session and needs a separate proof of approval. [Web Authentication API and secure contexts](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API) · [Apple LocalAuthentication](https://developer.apple.com/documentation/localauthentication) · [Android biometric authentication](https://developer.android.com/identity/sign-in/biometric-auth)

SMS ranks lower for OSphere because it adds a network service and ongoing operating costs to a local household feature. NIST flags risks associated with phone number porting and SIM changes. [NIST out-of-band authentication](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#oob)
