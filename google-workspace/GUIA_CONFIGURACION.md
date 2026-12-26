# Guía de Configuración: Google Workspace, Piensa Solutions y Calculadora de Precios

Este documento reúne los pasos exactos para conectar el formulario de `diplotech.es` con tu cuenta **Google Workspace (`hola@diplotech.es`)**, verificar los DNS en **Piensa Solutions** y presupuestar encargos complejos sin perder dinero.

---

## 1. Verificar DNS de `diplotech.es` en Piensa Solutions (para Google Workspace)

Si tu dominio `diplotech.es` está registrado en **Piensa Solutions** y quieres que `hola@diplotech.es` reciba y envíe el correo a través de **Google Workspace** (en lugar del buzón básico `mx.buzondecorreo.com` de Piensa), asegúrate de tener estos registros en **Piensa Solutions → Panel de Control → Dominios → Zona DNS**:

| Tipo | Host / Subdominio | Valor / Destino | Prioridad | Notas |
| :--- | :--- | :--- | :--- | :--- |
| **MX** | `@` (vacío) | `smtp.google.com` | `1` | Elimina `mx.buzondecorreo.com` cuando Google Workspace esté activo. |
| **TXT** | `@` (vacío) | `v=spf1 include:_spf.google.com ~all` | — | Evita que los emails de confirmación de citas caigan en Spam. |
| **TXT** | `google._domainkey` | *(Clave DKIM generada en admin.google.com → Gmail → Autenticar correo)* | — | Firma criptográfica oficial de DiploTech. |
| **TXT** | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:hola@diplotech.es` | — | Protege `diplotech.es` contra suplantaciones. |

*(Los registros `A` / `CNAME` que apuntan al servidor donde tienes alojada la web `diplotech.es` NO se tocan).*

---

## 2. Conectar el Formulario Web con Google Calendar, Sheets y Gmail (5 minutos)

1. Inicia sesión en el navegador con tu cuenta **`hola@diplotech.es`** y abre **[script.google.com](https://script.google.com/)**.
2. Pulsa **Nuevo proyecto** y ponle de nombre: `DiploTech Citas Web`.
3. Borra el contenido de `Código.gs` y pega íntegro el contenido de [`Code.gs`](file:///g:/MARCA%20PERSONAL/portfolio-pelotxo/google-workspace/Code.gs).
4. En la línea `33` de `Code.gs`, sustituye `EXACT_ADDRESS` por tu dirección real de recepción en Salobreña (y opcionalmente pega en `MAPS_URL` el enlace de Google Maps):
   ```javascript
   EXACT_ADDRESS: 'Calle Real 12, 18680 Salobreña (Granada)',
   ```
   *(Al estar solo en `Code.gs`, nadie puede ver tu dirección inspeccionando el código de la web; solo se envía por correo cuando se confirma una cita presencial).*
5. Comprueba en **Configuración del proyecto (icono de engranaje ⚙️)** que la zona horaria sea `(GMT+01:00) Madrid` (`Europe/Madrid`).
6. Arriba a la derecha, pulsa **Implementar → Nueva implementación**:
   - **Tipo:** `Aplicación web` (icono de engranaje junto a "Selecciona el tipo").
   - **Descripción:** `API Citas DiploTech v1`
   - **Ejecutar como:** `Yo (hola@diplotech.es)`
   - **Quién tiene acceso:** `Cualquier usuario` *(imprescindible para que el navegador de cualquier cliente pueda consultar las horas libres sin tener que iniciar sesión).*
7. Pulsa **Implementar**, autoriza los permisos de Calendar, Sheets y Gmail para tu cuenta `hola@diplotech.es`, y **copia la URL de la aplicación web** (termina en `/exec`).
8. Abre [`scripts/citas.js`](file:///g:/MARCA%20PERSONAL/portfolio-pelotxo/scripts/citas.js) y pega esa URL en la línea `11`:
   ```javascript
   const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/TU_ID_AQUI/exec';
   ```
9. Sube los archivos actualizados a tu servidor web. ¡Listo!
   - La primera reserva creará automáticamente en tu Google Drive la hoja **`DiploTech — Gestión de Citas y Taller`**.
   - Cualquier médico, recado o descanso que apuntes como *Ocupado* en tu **Google Calendar** de lunes a sábado (`08:00–20:00`) desaparecerá al instante del formulario web.

---

## 3. Guía Interna de Precios y Calculadora de Encargos Especiales (IA + Horas)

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
