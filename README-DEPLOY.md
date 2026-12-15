# Guía de Despliegue — Bon Fragance (`server/`)

Este repositorio gestiona únicamente el servidor activo de Bon Fragance (`server/`) y su despliegue directo a producción mediante **GitHub Actions** hacia cPanel (Phusion Passenger).

---

## 1. Flujo de Despliegue

* **`main`:** Rama única de producción (`https://bonfragance.store`).
* Cada `push` a `main` (o ejecución manual con `workflow_dispatch`) dispara `.github/workflows/deploy-production.yml`, que realiza:
  1. Checkout del repositorio y configuración de **Node.js 22**.
  2. Respaldo previo del servidor en `/home/ytbnaggkgz/backups/bonfragance.store-<timestamp>.tar.gz`.
  3. Copia de archivos mediante `rsync` (sin `--delete`, excluyendo `.git`, `.github`, `.env`, `.env.*`, `node_modules`, `public/productos`, `tmp`, `*.log`, `*.sql` y `*.pdf`).
  4. Activación de Node 22, ejecución de `npm install --omit=dev` y reinicio de Passenger (`touch tmp/restart.txt`).
  5. Verificación HTTP (`200`) de `https://bonfragance.store`.

---

## 2. Secretos Requeridos en GitHub

Configura estos secretos en **Settings → Secrets and variables → Actions**:

| Secreto | Descripción | Ejemplo / Valor |
| :--- | :--- | :--- |
| `SSH_HOST` | Hostname o IP del servidor cPanel | `bonfragance.store` o IP del servidor |
| `SSH_USER` | Usuario SSH de cPanel | `ytbnaggkgz` |
| `SSH_PORT` | Puerto SSH del servidor | `21098` |
| `SSH_KEY` | Llave privada SSH autorizada en cPanel | Contenido completo de la llave privada |

---

## 3. Comandos de Despliegue

```bash
git add .
git commit -m "Descripción del cambio"
git push origin main
```

También puedes lanzar el despliegue manualmente desde **GitHub → Actions → Deploy Production → Run workflow**.
