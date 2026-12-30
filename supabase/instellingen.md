# Instellingen in het Supabase-dashboard

Deze staan niet in code. Zet ze in **beide** projecten hetzelfde (rekenjerot-test en rekenjerot).

| Waar (Authentication → …) | Instelling | Waarde |
|---|---|---|
| Emails → SMTP Settings | Custom SMTP | `smtp.lettermint.co`, poort 465, gebruiker `lettermint`, wachtwoord = een eigen token per project |
| Emails → SMTP Settings | Afzender | `noreply@rekenjerot.nl`, naam `Reken je Rot!` (in test met `(test)` erachter) |
| Emails → Templates | Confirm sign up **en** Magic link | onderwerp `Je code voor Reken je Rot!`, inhoud uit `mail-inlogcode.html` |
| Sign In / Providers → Email | Email OTP Length | 6 |
| Sign In / Providers → Email | Email OTP Expiration | 900 (seconden = 15 minuten) |
| Sign In / Providers | Allow anonymous sign-ins | aan (voor apparaten met een koppelcode) |

SQL Editor: eerst `01-basis.sql` en `03-verwijderen.sql` (allebei één keer), daarna `02-controle.sql` (mag altijd opnieuw).

Zet tokens of wachtwoorden nooit in dit bestand.
