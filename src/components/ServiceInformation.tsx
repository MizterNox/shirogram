import { Link } from "react-router-dom";
import { ShiroMark } from "./ui";

const contact = "jaredvalerio2006@gmail.com";

export function ServiceLinks() {
  return (
    <nav className="service-links" aria-label="Información de la comunidad">
      <Link to="/rules">Normas</Link>
      <Link to="/privacy">Privacidad</Link>
      <Link to="/terms">Condiciones de uso</Link>
    </nav>
  );
}

export function ServiceInformation({ kind }: { kind: "privacy" | "terms" }) {
  const privacy = kind === "privacy";
  return (
    <main className="auth-card rules-page service-information">
      <Link className="brand brand-inline" to="/">
        shirogram <ShiroMark size={22} />
      </Link>
      <p className="eyebrow">SHIROGANE ACADEMY</p>
      <h1>{privacy ? "Política de privacidad" : "Condiciones de uso"}</h1>
      <p className="hint">Actualización: 2 de diciembre de 2026.</p>
      {privacy ? <PrivacyContent /> : <TermsContent />}
      <section aria-labelledby="service-contact">
        <h2 id="service-contact">Contacto y solicitudes</h2>
        <p>
          Administración de Shirogane Academy:{" "}
          <a href={`mailto:${contact}`}>{contact}</a>. Puedes escribir para
          pedir ayuda, corregir datos o solicitar la eliminación de tu cuenta y
          contenido. La administración comprobará que la solicitud corresponde
          al titular antes de realizar cambios. No envíes contraseñas, códigos
          de acceso ni documentos de identidad por esta vía.
        </p>
      </section>
      <ServiceLinks />
      <Link className="button secondary" to="/">
        Volver a SHIROGRAM
      </Link>
    </main>
  );
}

function PrivacyContent() {
  return (
    <>
      <p>
        SHIROGRAM es el espacio de roleplay de Shirogane Academy. Esta página
        explica qué información utiliza el servicio y quién puede verla.
      </p>
      <section>
        <h2>Acceso e identidad</h2>
        <p>
          Al entrar con Google o Discord, el proveedor comunica la identidad de
          tu cuenta, correo electrónico y los datos básicos de perfil que
          autorices, como nombre y avatar. Supabase gestiona la autenticación y
          almacena esa información de cuenta. SHIROGRAM no te pide la contraseña
          de Google o Discord.
        </p>
        <p>
          El perfil del personaje es independiente de esa identidad de acceso.
          Tu correo de inicio de sesión no aparece en el perfil del personaje ni
          en las publicaciones de la comunidad.
        </p>
      </section>
      <section>
        <h2>Contenido y visibilidad</h2>
        <p>
          Guardamos los datos de personaje que completes, tus imágenes,
          publicaciones, comentarios, me gusta, relaciones de seguimiento y
          aceptación de normas para ofrecer las funciones de la comunidad. La
          edad y el curso del perfil corresponden al personaje.
        </p>
        <p>
          Los demás miembros con acceso pueden ver tu perfil y tus
          interacciones. Las imágenes se sirven mediante direcciones públicas:
          quien conozca una URL puede abrirla o compartirla sin iniciar sesión.
          No subas información privada, documentos personales ni imágenes que no
          quieras hacer accesibles.
        </p>
        <p>
          Una confesión anónima oculta el autor a la comunidad, pero conserva su
          identidad para el staff. El anonimato no impide que una persona se
          identifique por lo que escribe o muestra en la imagen.
        </p>
      </section>
      <section>
        <h2>Moderación y problemas técnicos</h2>
        <p>
          Los reportes, actuaciones de moderación y diagnósticos de errores se
          usan para atender incidencias y cuidar la comunidad. El staff
          autorizado puede consultarlos y conocer la autoría de confesiones para
          moderar.
        </p>
        <p>
          Los avisos internos de error identifican al personaje afectado, la
          sección y un código técnico. La captura de incidencias de la
          aplicación excluye el texto de publicaciones y comentarios,
          contraseñas y tokens de sesión.
        </p>
      </section>
      <section>
        <h2>Servicios que intervienen</h2>
        <p>
          Utilizamos Supabase para cuentas y base de datos, Cloudflare para
          alojar la web y las imágenes, y Resend para enviar resúmenes técnicos
          de incidencias a la administración (únicamente metadatos técnicos, sin
          contenido de publicaciones, mensajes ni confesiones). Google o Discord
          intervienen según el acceso elegido. Esos proveedores también pueden
          tratar datos técnicos de conexión, como la dirección IP, conforme a
          sus propias políticas.
        </p>
        <p>
          El navegador conserva la sesión en almacenamiento local para mantener
          tu acceso. Puedes cerrar sesión en SHIROGRAM. También puedes retirar
          el acceso de la aplicación desde la configuración de Google o Discord;
          hacerlo no elimina automáticamente los datos ya guardados en
          SHIROGRAM.
        </p>
      </section>
      <section>
        <h2>Conservación y eliminación</h2>
        <p>
          Los datos de cuenta, personaje y contenido se conservan mientras
          formen parte del servicio, hasta que se tramita su eliminación o se
          retiran por moderación. La eliminación de cuenta se solicita a la
          administración; actualmente no hay un botón de borrado automático de
          cuenta.
        </p>
        <p>
          Las incidencias técnicas de la aplicación se depuran con una retención
          de 30 días. Las imágenes de subidas abandonadas durante más de 24
          horas se incluyen en una limpieza periódica. Las imágenes retiradas se
          eliminan del almacenamiento mediante esa limpieza; pueden persistir
          copias en cachés, dispositivos de otras personas o respaldos de los
          proveedores durante sus propios periodos de conservación.
        </p>
      </section>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <p>
        SHIROGRAM permite compartir la vida de los personajes de Shirogane
        Academy. Las historias y relaciones pertenecen al contexto ficticio del
        roleplay.
      </p>
      <section>
        <h2>Tu cuenta y tu personaje</h2>
        <p>
          Accede con una cuenta de Google o Discord que controles y cumple las
          condiciones del proveedor que utilices. Completa la identidad del
          personaje y acepta las normas oficiales antes de participar. La edad
          ficticia del perfil no verifica la edad real de quien usa el servicio.
        </p>
        <p>
          No suplantes a otras personas ni utilices el perfil para divulgar su
          identidad o datos personales. Mantén la distinción entre lo que ocurre
          dentro del personaje (IC) y fuera de él (OOC).
        </p>
      </section>
      <section>
        <h2>Publicaciones y convivencia</h2>
        <p>
          Comparte contenido que tengas autorización para publicar y respeta las{" "}
          <Link to="/rules">normas oficiales de la comunidad</Link>. Los
          perfiles, comentarios e imágenes son visibles según lo explicado en la{" "}
          <Link to="/privacy">política de privacidad</Link>.
        </p>
        <p>
          Las confesiones ocultan el autor ante la comunidad; el staff puede
          consultar su identidad para moderar. La opción anónima no exime del
          cumplimiento de las normas.
        </p>
      </section>
      <section>
        <h2>Reportes y moderación</h2>
        <p>
          Usa la opción de reportar para avisar sobre publicaciones fuera de las
          normas. El staff puede revisar reportes y retirar publicaciones. Las
          insignias de verificación y estudiante destacado son estados de la
          comunidad, no una acreditación de identidad real.
        </p>
        <p>
          Si necesitas aclarar una actuación de moderación o solicitar ayuda,
          contacta con la administración. Evita publicar datos de acceso o
          información privada al describir el problema.
        </p>
      </section>
      <section>
        <h2>Estado del servicio</h2>
        <p>
          SHIROGRAM se encuentra en beta. Puede haber interrupciones, cambios y
          límites de uso durante las pruebas. Conserva una copia de las imágenes
          que quieras guardar.
        </p>
        <p>
          Las normas oficiales y la información de estas páginas están
          disponibles para consulta sin iniciar sesión. Revisa su fecha de
          actualización cuando vuelvas a utilizarlas.
        </p>
      </section>
    </>
  );
}
