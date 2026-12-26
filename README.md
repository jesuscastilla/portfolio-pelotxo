# DiploTech — Servicios Informáticos, Desarrollo & Portfolio de Jesús Castilla

Sitio web comercial de **DiploTech** y portfolio de ingeniería / currículum vitae de **Jesús Castilla** en Salobreña (Costa Tropical, Granada).

[![Website](https://img.shields.io/badge/Website-diplotech.es-70B060?style=flat-square&logo=googlechrome&logoColor=white)](https://diplotech.es)
[![Stack](https://img.shields.io/badge/Stack-HTML5%20%7C%20CSS3%20%7C%20JS%20%7C%20Google%20Workspace-3A6F2E?style=flat-square)]()

---

## 🌐 Estructura del sitio (`diplotech.es`)

- **Portada comercial (`index.html` / `index-en.html`):**
  - Selector dual accesible: **Particulares (Reparación y mejora de PC con tarifas base «Desde X €»)** vs. **Empresas y asociaciones (Webs, Apps y Nube privada)**.
  - **Reserva de citas y consultas (`#cita` / `scripts/citas.js`)** sincronizada con **Google Workspace (`hola@diplotech.es`)** de lunes a sábado (`08:00–20:00`): cita presencial directa para servicios básicos del catálogo (enviando dirección exacta solo tras confirmar) y llamada telefónica o correo para encargos a medida.
- **Portfolio técnico de ingeniería (`portfolio.html` / `portfolio-en.html`):**
  - Perfil técnico de desarrollador de software y especialista en Linux/sistemas + 13 proyectos en producción e I+D sincronizados desde `proyectos.json` con `scripts/generar_proyectos.py`.
- **Currículum Vitae A4 (`curriculum.html` / `curriculum-en.html` / `curriculum.pdf`):**
  - Maquetación imprimible exacta en 2 páginas A4 (español e inglés).
- **Kit de Marca y Logotipos (`marca.html` + `assets/logos/`):**
  - Previsualizador y descargador interactivo con las 33 variantes PNG transparentes (`16px` a `1024px` en color, blanco y negro) y exportación sobre fondo sólido.
- **Integración Google Workspace y Google Business Profile (`google-workspace/`):**
  - `Code.gs`: Web App para Google Apps Script (Calendar + Sheets CRM + Gmail).
  - `GUIA_CONFIGURACION.md`: DNS en Piensa Solutions, despliegue en 5 minutos y calculadora interna de presupuestos (horas + IA).
  - `GOOGLE_BUSINESS_PROFILE.md`: Ficha optimizada de SEO local para Salobreña y Costa Tropical.

---

## 💻 Desarrollo local

```bash
python -m http.server 8765
# Abrir http://127.0.0.1:8765
```

---

<p align="center">
  <sub>© 2026 DiploTech · Jesús Castilla · Salobreña (Granada)</sub>
</p>
