# SETUP — Banco de Habilidades (AWS Amplify Gen 3)

Guía de configuración para el MVP de la hackaton **Amplify Your Ideas**.
Proyecto: página web que funciona como banco de habilidades (una persona publica
la habilidad que tiene y se conecta con otra para enseñarse mutuamente).

- **Meta MVP:** 15 de enero
- **Despliegue:** AWS Amplify (nueva versión Gen 3, re:Invent 2026), plan Basic (free tier)
- **Requisito hackaton:** usar el AWS Agent Toolkit con la skill `aws-amplify`

---

## Contexto: la nueva Amplify (Gen 3)

Amplify relanzada el 30 nov 2026 reúne en un solo servicio gestionado:
- Hosting web en CDN global (SSR: Next.js, SvelteKit, Astro, Nuxt, Vue, React/Vite o estático)
- Base de datos PostgreSQL gestionada
- Autenticación de usuarios integrada
- Data API autogenerada (con row-level security)

Usa el CLI `aws amplifygen3` y el archivo `amplify.jsonc`.
**NO** usar `npm create amplify` ni `npx ampx` (eso es Gen 2).

Regiones donde Gen 3 está disponible (verificado):
`us-east-1`, `us-east-2`, `us-west-2`, `eu-west-1`, `eu-central-1`,
`ap-northeast-1`, `ap-southeast-1`, `ap-southeast-2`, `ap-south-1`.
Recomendada para este proyecto: **us-east-1**.

---

## Checklist de setup

- [x] Crear usuario IAM con la política `AmplifyGen3ServiceAccess`
- [ ] Generar access keys del usuario
- [ ] Actualizar AWS CLI v2 (para tener el subcomando `amplifygen3`)
- [ ] `aws configure` con el usuario nuevo
- [ ] Verificar cuenta con `aws sts get-caller-identity`
- [ ] Verificar Node.js 24+
- [ ] Ajustar `mcp.json` si se usa perfil con nombre
- [ ] Instalar skill `aws-amplify` y reiniciar el agente
- [ ] Crear proyecto frontend y primer deploy a preview

---

## Paso 1: Access keys del usuario IAM

Consola: **IAM → Users → tu usuario → Security credentials → Create access key →
"Command Line Interface (CLI)"**.

Guarda el **Access Key ID** y el **Secret Access Key** (el secret solo se muestra una vez).

---

## Paso 2: Actualizar el AWS CLI v2

El subcomando `aws amplifygen3` solo existe en las versiones recientes del AWS CLI v2.
Si `aws amplifygen3 help` da el error `invalid choice 'amplifygen3'`, hay que actualizar.

```powershell
# Ver versión actual
aws --version

# Actualizar (instalador MSI oficial) — cerrar terminales de PowerShell primero
msiexec.exe /i https://awscli.amazonaws.com/AWSCLIV2.msi
```

Luego **abrir una terminal NUEVA** y verificar:

```powershell
aws --version          # debe ser aws-cli/2.x reciente
aws amplifygen3 help   # debe listar create, deploy, local, etc.
```

> Si sigue mostrando la versión vieja, puede haber dos instalaciones.
> Revisar con: `Get-Command aws -All`

---

## Paso 3: Configurar credenciales (`aws configure`)

Decidir perfil:

- **Perfil `default`** (más simple, no hay que tocar `mcp.json`):
  ```powershell
  aws configure
  ```
- **Perfil con nombre** (mantiene separada la otra cuenta; requiere ajustar `mcp.json`):
  ```powershell
  aws configure --profile amplify-hackathon
  ```

Valores:
```
AWS Access Key ID:     <access key del usuario>
AWS Secret Access Key: <secret>
Default region name:   us-east-1
Default output format: json
```

---

## Paso 4: Verificar la cuenta correcta

```powershell
aws sts get-caller-identity
# (añadir --profile amplify-hackathon si se usó perfil con nombre)
```

Confirmar que `Account` y `Arn` corresponden a TU cuenta y al usuario nuevo.

---

## Paso 5: Verificar Node.js

```powershell
node --version   # debe ser v24 o superior
```

---

## Paso 6: Ajustar mcp.json (SOLO si se usó perfil con nombre)

Archivo: `C:\Users\Juan Diego\.kiro\settings\mcp.json`
Cambiar en cada servidor `"AWS_PROFILE": "default"` por el nombre del perfil
(ej. `"amplify-hackathon"`) y unificar la región en `us-east-1`.
Si se usó el perfil `default`, no hay que tocar nada.

---

## Paso 7: Instalar la skill de Amplify (requisito hackaton)

```powershell
aws agent-toolkit add-skill --skill-name aws-amplify
```

Luego **reiniciar el agente**: nueva sesión de chat, o
`Ctrl + Shift + P` → "Developer: Reload Window", o cerrar y reabrir Kiro.

---

## Paso 8: Crear el proyecto y primer deploy

```powershell
# Crear app frontend (ejemplo con Next.js)
npx create-next-app@latest skillbank
cd skillbank
aws amplifygen3 local init

# Primer deploy a preview (URL pública para los jueces)
aws amplifygen3 deploy
#  -> Visit: https://preview-xxxx--skillbank.amplify.app
```

---

## Paso 9: Backend (Postgres + Auth) — cuando el frontend esté listo

Requiere Docker o Finch corriendo para ejecutar el backend en local.

```powershell
aws amplifygen3 local backend add
aws amplifygen3 local run
aws amplifygen3 local migration create --description "create profiles and skills"
# aplicar migración y desplegar
aws amplifygen3 deploy
```

Modelo de datos mínimo del MVP:
- `profiles` — datos del usuario
- `skills` — habilidad que ofrece / habilidad que busca
- `matches` — conexiones entre personas
- RLS para que cada quien edite solo lo suyo pero vea las habilidades públicas de los demás.

---

## Paso 10: Deploy a producción (URL estable para entrega)

```powershell
aws amplifygen3 deploy --env production
#  -> https://skillbank.amplify.app
```

---

## Comandos útiles

| Comando | Para qué |
|---|---|
| `aws amplifygen3 app get` | Ver uso y estado de la app |
| `aws amplifygen3 branch list --env preview` | Listar ramas del preview |
| `aws amplifygen3 deploy` | Desplegar a preview |
| `aws amplifygen3 deploy --env production` | Desplegar a producción |
| `aws amplifygen3 app delete --app skillbank --yes` | Borrar la app (limpieza) |

---

## Notas de seguridad

- Usar usuario IAM (no root) y habilitar MFA en el root.
- La política `AmplifyGen3ServiceAccess` es amplia (`Resource: "*"`); aceptable para
  hackaton con cuenta dedicada. Restringir después para producción.
- En la política, `bedrock:Converse` y `bedrock:ConverseStream` NO son acciones IAM
  válidas (el validador las rechaza). `bedrock:InvokeModel` e
  `bedrock:InvokeModelWithResponseStream` ya cubren esas operaciones. Bedrock es
  opcional y solo se necesita si se usa IA.
