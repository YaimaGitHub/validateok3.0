import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function LicenseFormatCard() {
  return (
    <Card className="bg-muted/50">
      <CardHeader>
        <CardTitle className="text-lg">Formato de licencia UPLINK</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-2">
          <p className="text-muted-foreground">La clave de licencia sigue el formato:</p>
          <code className="block overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
            {"{hash_bcrypt}@{license_id}@{fecha_activacion}@{dias_validez}@{nombre_propietario}"}
          </code>
        </div>

        <p className="text-muted-foreground">
          El hash bcrypt se calcula sobre{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            {"{fecha}-{dias}-{nombre}"}
          </code>{" "}
          y se guarda con prefijo <code className="rounded bg-background px-1 font-mono text-foreground">$2b$</code>, igual que en la tabla lic_info. El ID de licencia viaja en la clave pero no entra en la firma.
        </p>

        <p className="text-muted-foreground">
          La firma es la misma que usaba BITSELL: bcrypt sobre{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            {"{fecha}-{días}-{propietario}"}
          </code>
          . UPLINK emite hashes <code className="rounded bg-background px-1 font-mono text-foreground">$2b$</code>; al
          validar se aceptan <code className="rounded bg-background px-1 font-mono text-foreground">$2b$</code>,{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">$2y$</code> (PHP password_hash) y{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">$2a$</code>, con un costo entre 10 y
          14.
        </p>

        <p className="text-muted-foreground">
          Los códigos manuales de BITSELL (<code className="rounded bg-background px-1 font-mono text-foreground">
            {"{hash}@{días}"}
          </code>
          ) firman el <code className="rounded bg-background px-1 font-mono text-foreground">init</code>, los días y el
          propietario de <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>; en sus
          renovaciones el <code className="rounded bg-background px-1 font-mono text-foreground">init</code> no cambia
          y <code className="rounded bg-background px-1 font-mono text-foreground">qty</code> pasa a ser el total de
          días desde esa fecha. Valídalos en{" "}
          <span className="font-medium text-foreground">Validar existente</span> junto con la fecha de activación y el
          propietario (el ID se muestra pero no entra en la firma). Ese formulario también rellena los campos al pegar
          una clave UPLINK completa, un SQL <code className="rounded bg-background px-1 font-mono text-foreground">INSERT</code>/
          <code className="rounded bg-background px-1 font-mono text-foreground">UPDATE</code> de{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code> o un código{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">hash@días</code>.
        </p>

        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>El nombre del propietario no puede contener el carácter @.</li>
          <li>El ID de licencia solo admite letras, números, guion y guion bajo.</li>
          <li>La fecha de activación debe existir realmente y usar el formato YYYY-MM-DD.</li>
          <li>Las claves pegadas con saltos de línea o espacios alrededor de @ se limpian antes de validar.</li>
        </ul>
      </CardContent>
    </Card>
  )
}
