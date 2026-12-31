# Cupos de fotos y alertas

En **Mis plantas**, cada cuenta ve el número de fichas con foto y su cupo vigente. La cuenta con el ID de Supabase configurado en `PHOTO_ADMIN_USER_ID` ve además el consumo estimado de todo el bucket y los avisos. El panel se consulta al abrir la sección y con **Actualizar**.

## Qué se limita

- El cupo inicial es de 100 fotos por alumno. En Administración podés modificar el cupo general o abrir una cuenta en Usuarios y fijar un cupo personalizado. Usar general elimina la excepción. Si el nuevo cupo es menor que la cantidad actual, se conservan las fotos y se bloquean nuevas altas hasta liberar espacio. La miniatura cuenta junto con su foto. Al reemplazar una imagen se permite un lugar temporal mientras se guarda la ficha y se retira la foto anterior.
- Se autorizan hasta 10 subidas en un minuto y 120 por día, incluidos reemplazos. El día cambia a medianoche de Argentina (UTC−3). Una autorización cuenta aunque falle la conexión. Si se supera un límite de ritmo, queda un aviso durante 24 horas.
- La API requiere una cuenta confirmada de @agro.uba.ar. Las altas de fotos deben usar R2 con `NEXT_PUBLIC_USE_R2=true`.
- El panel muestra alertas al alcanzar 5, 7,5 y 9 GB. La API rechaza subidas y reemplazos que llevarían la estimación a 9 GB o más. Se mantienen las lecturas, los borrados y la edición de textos.

## Cómo se calcula

El servidor mantiene un contador privado en `_internal/photo-usage-v1.json`. No lo borres ni lo incluyas en reglas de vencimiento. Se usan escrituras condicionales para coordinar subidas simultáneas. Si se pierde acceso al contador, las nuevas autorizaciones pueden fallar.

El recuento inicial suma los objetos del bucket salvo el contador. Se repite en la primera subida o consulta de administración después de 24 horas. Entre recuentos se reserva el tamaño completo de cada autorización. Los borrados y las cargas fallidas pueden inflar la estimación hasta el próximo recuento. Para el cupo personal se consultan también los objetos de la cuenta y se mantienen reservas durante cuatro minutos. Una foto sin ficha puede ocupar lugar.

El control cubre las subidas a través de esta aplicación. No mide las operaciones de lectura o escritura facturadas, otros buckets, créditos de Netlify ni modificaciones externas en tiempo real. El panel de Cloudflare es la referencia de facturación.

## Administración y Resend

La cuenta administradora se identifica por PHOTO_ADMIN_USER_ID en el servidor y por la huella de su UUID en supabase/setup-herbarium-admin.sql. Al cambiar de administrador se deben actualizar las dos configuraciones. Ejecutá ese archivo una vez en el editor SQL del proyecto Supabase para habilitar el padrón y la actividad. La consulta filtra cuentas institucionales y no requiere la clave de servicio. Hasta entonces, /administracion ofrece una vista parcial del propio administrador.

La actividad registra la última interacción con el herbario en intervalos de diez minutos. La antigüedad y el último inicio de sesión provienen de Supabase Auth. Las altas se agrupan por semestre calendario. El inventario R2 incluye miniaturas, archivos sin ficha y cargas en curso. No hay eliminación automática de datos.

Para probar los avisos en .env.local y luego en las variables de servidor de producción de Netlify:

- RESEND_API_KEY debe ser una clave con permiso de envío, marcada como secreta.
- ALERT_EMAIL_TO es una dirección única que recibirá los avisos.
- ALERT_EMAIL_FROM es el remitente. Con onboarding@resend.dev solo se permiten pruebas al correo de tu propia cuenta de Resend. Para otros destinos usá un dominio verificado.

Desplegá la versión con estas variables y pulsá «Enviar correo de prueba» en Administración. La aceptación de Resend no confirma la entrega. La API limita cada tipo de aviso de consumo a uno en 24 horas. El control diario de Netlify se ejecuta a las 9 de Argentina. Informa fallos de inventario y pares incompletos, revisa cupos y consumo los lunes y envía un resumen de almacenamiento el día 1. No incluye nombres ni correos de estudiantes. Si faltan credenciales, los avisos web siguen activos.

- [Claves de Resend](https://resend.com/api-keys)
- [Remitentes de prueba](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)

## Pruebas sin mensajes reales

```sh
npx tsc tests/photo-quota.test.ts --module commonjs --target es2022 --esModuleInterop --skipLibCheck --outDir .next/check-quota
node --test .next/check-quota/tests/photo-quota.test.js
```
