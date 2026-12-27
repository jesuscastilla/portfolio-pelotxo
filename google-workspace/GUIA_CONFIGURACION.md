# Guía de Configuración: Citas DiploTech (0 €/mes), DNS Piensa Solutions y Calculadora de Precios

Tu sistema de citas de **`diplotech.es`** ya está **desplegado, conectado y operativo** a **0 €/mes**, uniendo tu cuenta profesional **`hola@diplotech.es`** con tu cuenta personal **`jesuscastillalacal@gmail.com`** (manteniendo intacta tu Protección Avanzada).

---

## 1. Arquitectura Activa (Todo YA configurado)

- **Correo `hola@diplotech.es` (Piensa Solutions):**
  - `MX 10` → `mx.buzondecorreo.com` *(recibe todos los correos en tu buzón actual de Piensa Solutions sin cuotas extra)*.
  - `SPF` → `v=spf1 include:_spf.buzondecorreo.com include:_spf.google.com ~all` *(autoriza tanto tus envíos desde Piensa como las confirmaciones automáticas de citas enviadas desde Google Apps Script)*.
  - `DMARC` (`_dmarc.diplotech.es`) → **`v=DMARC1; p=none; rua=mailto:hola@diplotech.es; adkim=r; aspf=r; pct=100`** *(recomendado mientras se use `MailApp` en la cuenta gratuita de Google: como `MailApp` envía desde `maestro.bounces.google.com` sin firma DKIM propia de `diplotech.es`, una política `p=quarantine` envía las confirmaciones de citas directamente a Spam).*
  - **Importante:** Solo cambies `MX` a `smtp.google.com` si en el futuro contratas un plan de pago de Google Workspace para el dominio `diplotech.es` (donde también podrás activar DKIM nativo y volver a `p=quarantine`).
- **Calendarios unidos bidireccionalmente:**
  - `jesuscastillalacal@gmail.com` (`Personal`) ↔ `hola@diplotech.es`.
  - Cualquier evento que apuntes en tu calendario personal **bloquea automáticamente** esos huecos en el formulario de `diplotech.es`.
  - Las citas reservadas desde la web aparecen en el calendario de `hola@diplotech.es` y también visibles y editables desde tu cuenta personal `jesuscastillalacal@gmail.com`.
- **Backend de citas en vivo (`DiploTech Citas Web` en `hola@diplotech.es`):**
  - **Editor Apps Script:** [Abrir proyecto en script.google.com](https://script.google.com/u/1/home/projects/1UC9Wd5x2Dek9XkK8GoF2sH674uPI2RrezKQZTYEJhex8faxORmxvbsel/edit)
  - **Endpoint conectado en `scripts/citas.js`:** `https://script.google.com/macros/s/AKfycbxvXVphobvcUQocqWjlgvoTOXc76aX70ER8bgD8UqFvVXAx3keZY_vle9byI3-Yrnhh/exec`
- **Hoja CRM en Google Sheets (compartida con ambas cuentas):**
  - **[Abrir DiploTech — Gestión de Citas y Taller](https://docs.google.com/spreadsheets/d/1uGCkxvRdSC4h0fWZiSYjsCAjI9pSYeSBrudUxEwPJvo/edit)**
  - **Cómo poner tu dirección exacta de entrega en Salobreña (10 segundos, sin tocar código):**
    1. Abre la hoja anterior (desde `hola@diplotech.es` o `jesuscastillalacal@gmail.com`).
    2. Entra en la pestaña **`Configuración`**.
    3. Escribe tu calle y número exactos en la celda **`B2`** (y opcionalmente un enlace de Google Maps en **`B3`**).
    - A partir de ese instante, solo los correos de confirmación de **citas presenciales** incluirán esa dirección automáticamente. Mientras `B2` esté vacía, enviará un aviso limpio de privacidad sin placeholders.
- **Google Business Profile:**
  - Invitación enviada a `hola@diplotech.es` como **Propietario** (acepta el correo de invitación en tu buzón `hola@diplotech.es` para quedar unido definitivamente).

---

## 2. Guía Interna de Precios y Calculadora de Encargos Especiales (IA + Horas)

### A. Tarifas base públicas en la web (Mano de obra — piezas aparte)

| Servicio | Precio público web | Cuándo subir del «Desde…» |
| :--- | :--- | :--- |
| **Diagnóstico de avería** | **15 €** *(100 % descontables si repara)* | Fijo para cubrir tiempo de desmontaje/pruebas si deciden no arreglarlo. |
| **Limpieza de virus y optimización** | **Desde 35 €** | Subir a **45–50 €** si requiere desinfección manual compleja o recuperación de cuentas. |
| **Formateo + reinstalación limpia** | **Desde 40 €** *(sin datos)* / **55 €** *(con datos)* | Subir a **65–75 €** si hay más de 300 GB de copia de seguridad o configuración de muchos programas específicos. |
| **Cambio de RAM, tarjeta de red, fuente…** | **Desde 25 €** *(+ pieza)* | **25 €** si es acceso directo (sobremesa/tapa inferior); **35–45 €** en portátiles sellados donde hay que levantar placa base. |
| **Cambio a disco SSD + sistema/clonado** | **Desde 55 €** *(+ SSD)* | Subir a **65–70 €** si el disco mecánico antiguo tiene sectores defectuosos que ralentizan el clonado. |
| **Limpieza física + pasta térmica** | **Desde 35 €** *(torre)* / **45 €** *(portátil)* | Subir a **55–60 €** en portátiles gaming con metal líquido o múltiples thermal pads. |

### B. Fórmula para encargos complejos (Sistemas avanzados / Hackintosh / NAS / Scripts / Webs)

Para cualquier trabajo que entre por **«Otras cosas» (Llamada o Correo)**, aplica siempre esta regla antes de dar presupuesto cerrado:

$$\text{Presupuesto Cerrado} = (\text{Horas estimadas} \times 38\text{ €/h}) + \text{Suplemento IA / Herramientas} + \text{Piezas}$$

| Tipo de encargo especial | Horas típicas | Suplemento IA / I+D | Rango recomendado al cliente |
| :--- | :--- | :--- | :--- |
| **Estación OpenCore / Hackintosh** *(hardware ya verificado como compatible)* | 4 – 6 h *(EFI, mapeo USB, ACPI, audio, red, pruebas)* | **20 – 30 €** | **160 € – 240 €** *(pedir siempre lista de CPU, placa, GPU y Wi-Fi antes de aceptar)* |
| **Arranque dual Linux a medida / Rescate PC antiguo con sistema ligero** | 1.5 – 2.5 h | **0 – 10 €** | **60 € – 95 €** |
| **Puesta en marcha NAS doméstico / Nextcloud + copias automáticas** | 3 – 5 h | **15 €** | **130 € – 210 €** *(+ hardware)* |
| **Web corporativa estática rápida (estilo Lebeche / DiploTech)** | 10 – 18 h | **25 – 40 €** | **420 € – 750 €** *(según idiomas, secciones y dominio/correo)* |
