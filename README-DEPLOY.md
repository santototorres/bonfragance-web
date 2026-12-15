# Guía de Despliegue — Bon Fragance (`server/`)

Este repositorio gestiona únicamente el servidor activo de Bon Fragance (`server/`) y su despliegue automatizado mediante **GitHub Actions** hacia cPanel (Phusion Passenger).

---

## 1. Flujo de Ramas

* **`staging`:** Rama de preproducción. Cada `push` a `staging` ejecuta automáticamente `.github/workflows/deploy-staging.yml` usando el environment `staging`.
* **`main`:** Rama de producción (`bonfragance.store`). Cada `push` a `main` ejecuta `.github/workflows/deploy-production.yml` usando el environment `production`, el cual debe tener **aprobación manual** configurada en GitHub antes de ejecutarse.

Flujo recomendado:
1. Desarrollar y probar cambios en local o en una rama de trabajo.
2. Fusionar o subir cambios a `staging` y validar el sitio de pruebas.
3. Crear un Pull Request de `staging` hacia `main` (o hacer merge local a `main` y `push`).
4. Aprobar el despliegue manualmente en la pestaña **Actions** de GitHub cuando el environment `production` lo solicite.

---

## 2. Configuración en GitHub (Secrets y Environments)

### Environments (Settings → Environments)
1. Crear **`staging`** (despliegue automático al hacer push a `staging`).
2. Crear **`production`** y activar **Required reviewers** agregando tu usuario de GitHub para exigir aprobación manual antes de desplegar a producción.

### Secrets (Settings → Secrets and variables → Actions)
Configura estos secretos en el repositorio (o por environment):

| Secreto | Descripción | Ejemplo / Valor |
| :--- | :--- | :--- |
| `SSH_HOST` | Hostname o IP del servidor cPanel | `bonfragance.store` o IP del servidor |
| `SSH_USER` | Usuario SSH de cPanel | `ytbnaggkgz` |
| `SSH_PORT` | Puerto SSH del servidor | `21098` |
| `SSH_KEY` | Llave privada SSH (PEM/OpenSSH) autorizada en cPanel | Contenido completo de `id_rsa` / `id_ed25519` |
| `STAGING_PATH` | Ruta absoluta de staging en el servidor | `/home/ytbnaggkgz/staging.bonfragance.store` |
| `DEPLOY_PATH` | Ruta absoluta de producción en el servidor | `/home/ytbnaggkgz/bonfragance.store` |

> **Nota de seguridad:** Los workflows **no** usan `--delete` en `rsync` y excluyen `.env`, `node_modules`, `public/productos`, `tmp`, `*.log`, `*.sql` y `*.pdf` para no sobrescribir credenciales, imágenes del catálogo ni archivos de otros sitios en el hosting.

---

## 3. Comandos para Probar Staging y Producción

### Crear y probar `staging`
```bash
# Crear la rama staging a partir de main (solo la primera vez)
git checkout -b staging
git push -u origin staging
```

Para futuros cambios en staging:
```bash
git checkout staging
git add .
git commit -m "Descripción del cambio"
git push origin staging
```

### Desplegar a `main` (Producción)
```bash
git checkout main
git merge staging
git push origin main
```
Luego ve a **GitHub → Actions → Deploy Production**, revisa el job pendiente y haz clic en **Review deployments → Approve and deploy**.
