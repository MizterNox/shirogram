# Pruebas reales de imágenes · 27 de noviembre de 2026

Cuenta: mizternox. Interfaz localhost conectada al Supabase y R2 reales.

- Archivo de 8.388.609 bytes: rechazado en el formulario por superar el límite de 8 MiB, sin habilitar publicación.
- Archivo de 128 bytes con extensión PNG y contenido inválido: subido mediante URL firmada, rechazado por la Edge Function con «PNG inválido». No generó publicación.
- JPEG sintético de 4000 × 3000 (12 MP), 70.835 bytes: PUT firmado, procesamiento en Edge Function y publicación completados sin error.
- Imagen final cargada desde R2: naturalWidth=2048, naturalHeight=1536, complete=true. Proporción conservada.
- La publicación técnica se retiró mediante moderate bajo la identidad staff. La reserva inválida se marcó para limpieza; se solicitó la limpieza real desde la base de datos.
- La publicación real «Wasaa» no se modificó.

Alcance: la imagen grande es sintética, de color uniforme; no equivale a una fotografía compleja de 8 MiB. Esta prueba acredita el recorrido funcional con 12 MP, no un benchmark de CPU/memoria del entorno Edge ni una garantía de capacidad bajo carga. Siguen pendientes la prueba de firma vencida, objeto ajeno desde otra cuenta y fotografías complejas cercanas al límite.

Los archivos de prueba están en work/ y no se guardan como contenido de usuarios en el repositorio.
