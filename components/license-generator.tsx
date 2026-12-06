"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertCircle, CheckCircle2, Copy, Key, Shield, Database, Calendar, User, Hash, Clock } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

interface GeneratedLicense {
  licenseId: string
  ownerName: string
  validityDays: number
  activationDate: string
  hashString: string
  fullLicenseKey: string
  licInfoData: {
    id: number
    init: string
    qty: number
    owner: string
    string: string
    license_id: string
  }
}

interface ValidationResult {
  isValid: boolean
  message: string
  parsedData?: {
    hashString: string
    licenseId: string
    activationDate: string
    validityDays: number
    ownerName: string
  }
  expirationDate?: string
  daysRemaining?: number
  isExpired?: boolean
}

export default function LicenseGenerator() {
  // Estado para generación
  const [licenseId, setLicenseId] = useState("")
  const [ownerName, setOwnerName] = useState("")
  const [validityDays, setValidityDays] = useState("365")
  const [activationDate, setActivationDate] = useState(new Date().toISOString().split("T")[0])
  const [generatedLicense, setGeneratedLicense] = useState<GeneratedLicense | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  // Estado para validación
  const [licenseKeyToValidate, setLicenseKeyToValidate] = useState("")
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null)
  const [isValidating, setIsValidating] = useState(false)

  // Copiar al portapapeles
  const copyToClipboard = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text)
    alert(`${label} copiado al portapapeles`)
  }

  // Generar licencia
  const handleGenerate = async () => {
    if (!licenseId || !ownerName || !validityDays || !activationDate) {
      setGenerateError("Por favor, complete todos los campos")
      return
    }

    setIsGenerating(true)
    setGenerateError(null)

    try {
      const response = await fetch("/api/license/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseId,
          ownerName,
          validityDays: parseInt(validityDays),
          activationDate
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Error al generar la licencia")
      }

      setGeneratedLicense(data)
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "Error desconocido")
    } finally {
      setIsGenerating(false)
    }
  }

  // Validar licencia
  const handleValidate = async () => {
    if (!licenseKeyToValidate.trim()) {
      setValidationResult({
        isValid: false,
        message: "Por favor, ingrese una clave de licencia"
      })
      return
    }

    setIsValidating(true)

    try {
      const response = await fetch("/api/license/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: licenseKeyToValidate.trim() })
      })

      const data = await response.json()
      setValidationResult(data)
    } catch {
      setValidationResult({
        isValid: false,
        message: "Error al validar la licencia"
      })
    } finally {
      setIsValidating(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <Shield className="h-10 w-10 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">Sistema de Licencias BITSELL</h1>
          </div>
          <p className="text-muted-foreground">
            Genera y valida licencias compatibles con el sistema BITSELL POS
          </p>
        </div>

        <Tabs defaultValue="generate" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="generate" className="flex items-center gap-2">
              <Key className="h-4 w-4" />
              Generar Licencia
            </TabsTrigger>
            <TabsTrigger value="validate" className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Validar Licencia
            </TabsTrigger>
          </TabsList>

          {/* Tab: Generar */}
          <TabsContent value="generate" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="h-5 w-5" />
                  Generar Nueva Licencia
                </CardTitle>
                <CardDescription>
                  Ingrese los datos para generar una licencia compatible con el sistema
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="licenseId" className="flex items-center gap-2">
                      <Hash className="h-4 w-4" />
                      ID de Licencia
                    </Label>
                    <Input
                      id="licenseId"
                      placeholder="Ej: 1779504437"
                      value={licenseId}
                      onChange={(e) => setLicenseId(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Identificador único de la licencia (timestamp o número)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ownerName" className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Nombre del Propietario
                    </Label>
                    <Input
                      id="ownerName"
                      placeholder="Ej: Mi Negocio S.A."
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Nombre del negocio o cliente
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="activationDate" className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Fecha de Activación
                    </Label>
                    <Input
                      id="activationDate"
                      type="date"
                      value={activationDate}
                      onChange={(e) => setActivationDate(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Fecha de inicio de la licencia
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="validityDays" className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Días de Validez
                    </Label>
                    <Input
                      id="validityDays"
                      type="number"
                      placeholder="365"
                      value={validityDays}
                      onChange={(e) => setValidityDays(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Duración de la licencia en días
                    </p>
                  </div>
                </div>

                {generateError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{generateError}</AlertDescription>
                  </Alert>
                )}

                <Button 
                  onClick={handleGenerate} 
                  className="w-full"
                  disabled={isGenerating}
                >
                  {isGenerating ? "Generando..." : "Generar Licencia"}
                </Button>
              </CardContent>
            </Card>

            {/* Resultado de generación */}
            {generatedLicense && (
              <Card className="border-green-500/50 bg-green-500/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-5 w-5" />
                    Licencia Generada Exitosamente
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Clave de licencia */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Clave de Licencia Completa</Label>
                    <div className="relative">
                      <Textarea
                        readOnly
                        value={generatedLicense.fullLicenseKey}
                        className="pr-12 font-mono text-sm bg-muted"
                        rows={3}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="absolute top-2 right-2"
                        onClick={() => copyToClipboard(generatedLicense.fullLicenseKey, "Clave de licencia")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Esta es la clave que debe introducir el cliente en el sistema
                    </p>
                  </div>

                  <Separator />

                  {/* Datos desglosados */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">ID Licencia</Label>
                      <p className="font-mono">{generatedLicense.licenseId}</p>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Propietario</Label>
                      <p>{generatedLicense.ownerName}</p>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Fecha Activación</Label>
                      <p>{generatedLicense.activationDate}</p>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Días de Validez</Label>
                      <p>{generatedLicense.validityDays.toLocaleString()} días</p>
                    </div>
                  </div>

                  <Separator />

                  {/* SQL */}
                  <div className="space-y-2">
                    <Label className="font-semibold flex items-center gap-2">
                      <Database className="h-4 w-4" />
                      Datos para Base de Datos (lic_info)
                    </Label>
                    <div className="bg-muted p-4 rounded-lg font-mono text-sm overflow-x-auto">
                      <pre className="whitespace-pre-wrap">
{`{
  "id": ${generatedLicense.licInfoData.id},
  "init": "${generatedLicense.licInfoData.init}",
  "qty": ${generatedLicense.licInfoData.qty},
  "owner": "${generatedLicense.licInfoData.owner}",
  "string": "${generatedLicense.licInfoData.string}",
  "license_id": "${generatedLicense.licInfoData.license_id}"
}`}
                      </pre>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(JSON.stringify(generatedLicense.licInfoData, null, 2), "Datos JSON")}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Copiar JSON
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Tab: Validar */}
          <TabsContent value="validate" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5" />
                  Validar Licencia
                </CardTitle>
                <CardDescription>
                  Pegue una clave de licencia para verificar su autenticidad y estado
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="licenseKey">Clave de Licencia</Label>
                  <Textarea
                    id="licenseKey"
                    placeholder="Pegue aquí la clave de licencia completa..."
                    value={licenseKeyToValidate}
                    onChange={(e) => setLicenseKeyToValidate(e.target.value)}
                    rows={3}
                    className="font-mono text-sm"
                  />
                </div>

                <Button 
                  onClick={handleValidate} 
                  className="w-full"
                  disabled={isValidating}
                >
                  {isValidating ? "Validando..." : "Validar Licencia"}
                </Button>
              </CardContent>
            </Card>

            {/* Resultado de validación */}
            {validationResult && (
              <Card className={validationResult.isValid 
                ? validationResult.isExpired 
                  ? "border-yellow-500/50 bg-yellow-500/5"
                  : "border-green-500/50 bg-green-500/5"
                : "border-red-500/50 bg-red-500/5"
              }>
                <CardHeader>
                  <CardTitle className={`flex items-center gap-2 ${
                    validationResult.isValid 
                      ? validationResult.isExpired ? "text-yellow-600" : "text-green-600"
                      : "text-red-600"
                  }`}>
                    {validationResult.isValid ? (
                      validationResult.isExpired ? (
                        <AlertCircle className="h-5 w-5" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5" />
                      )
                    ) : (
                      <AlertCircle className="h-5 w-5" />
                    )}
                    {validationResult.isValid ? "Licencia Válida" : "Licencia Inválida"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert variant={validationResult.isValid 
                    ? validationResult.isExpired ? "default" : "default"
                    : "destructive"
                  }>
                    <AlertDescription className="font-medium">
                      {validationResult.message}
                    </AlertDescription>
                  </Alert>

                  {validationResult.parsedData && (
                    <>
                      <Separator />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">ID Licencia</Label>
                          <p className="font-mono">{validationResult.parsedData.licenseId}</p>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Propietario</Label>
                          <p>{validationResult.parsedData.ownerName}</p>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Fecha Activación</Label>
                          <p>{validationResult.parsedData.activationDate}</p>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Días de Validez</Label>
                          <p>{validationResult.parsedData.validityDays.toLocaleString()} días</p>
                        </div>
                        {validationResult.expirationDate && (
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Fecha Expiración</Label>
                            <p>{validationResult.expirationDate}</p>
                          </div>
                        )}
                        {validationResult.daysRemaining !== undefined && (
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Estado</Label>
                            <Badge variant={validationResult.isExpired ? "destructive" : "default"}>
                              {validationResult.isExpired 
                                ? `Expirada hace ${Math.abs(validationResult.daysRemaining)} días`
                                : `${validationResult.daysRemaining} días restantes`
                              }
                            </Badge>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Info del formato */}
        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-lg">Formato de Licencia BITSELL</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              La clave de licencia sigue el formato:
            </p>
            <code className="block bg-background p-3 rounded text-sm font-mono">
              {"{hash_bcrypt}@{license_id}@{fecha_activacion}@{dias_validez}@{nombre_propietario}"}
            </code>
            <p className="text-sm text-muted-foreground mt-2">
              El hash bcrypt se genera a partir del string: <code className="bg-background px-1 rounded">{"{fecha}-{dias}-{nombre}"}</code>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
