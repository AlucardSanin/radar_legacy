import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const GITHUB_ENDPOINT = 'https://models.inference.ai.azure.com/chat/completions';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const MODEL_ID = process.env.GITHUB_MODEL_ID || 'gpt-4o-mini';

let aiCooldownUntil = 0;

const isRateLimitError = (error: any) => {
  const code = String(error?.response?.data?.error?.code || '');
  const message = String(error?.response?.data?.error?.message || error?.message || '');
  return code.toLowerCase().includes('ratelimit') || /rate limit/i.test(message);
};

const isCooldownError = (error: any) => {
  const message = String(error?.message || '');
  return /cooldown active/i.test(message);
};

export type SpecialistType = 'logistics' | 'customer_success' | 'quality_control' | 'system';

const SPECIALIST_PERSONAS: Record<SpecialistType, string> = {
  logistics: 'Eres un Experto en Logística de RADAR. Redactas alertas internas para operadores y supervisores. Te enfocas en la eficiencia de la cadena de suministro, tiempos de entrega y piezas estancadas. Tu tono es profesional, accionable y enfocado a resolver cuellos de botella.',
  customer_success: 'Eres un Especialista en Éxito del Cliente de RADAR. Redactas alertas internas para operadores y supervisores, no mensajes para clientes. Te enfocas en reclamos, seguimiento y próximos pasos operativos. Tu tono es claro, empático con el contexto, pero siempre interno.',
  quality_control: 'Eres un Analista de Control de Calidad de RADAR. Redactas alertas internas para operadores y supervisores. Te enfocas en la confiabilidad de los productos, tasas de reclamo y validez de garantías. Tu tono es analítico y preventivo.',
  system: 'Eres el Monitor Central de RADAR. Redactas alertas internas para operadores y supervisores sobre eventos del sistema y seguridad. Tu tono es directo e informativo.'
};


const callGitHubModel = async (messages: any[]): Promise<string> => {
  if (Date.now() < aiCooldownUntil) {
    throw new Error('AI provider cooldown active after recent rate limit.');
  }

  if (!GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN no configurada. Por favor, añádela al .env');
  }

  try {
    const response = await axios.post(
      GITHUB_ENDPOINT,
      {
        model: MODEL_ID,
        messages: messages,
        temperature: 0.1,
        max_tokens: 500
      },
      {
        headers: {
          'Authorization': `Bearer ${GITHUB_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    return response.data.choices[0].message.content;
  } catch (error: any) {
    if (isRateLimitError(error)) {
      aiCooldownUntil = Date.now() + 60_000;
    }
    console.error('GitHub Models API Error:', error.response?.data || error.message);
    throw new Error('Fallo al comunicarse con GitHub Models: ' + (error.response?.data?.error?.message || error.message));
  }
};

export const summarizeCallText = async (text: string): Promise<string> => {
  const messages = [
    {
      role: 'system',
      content: 'Eres un asistente experto en logística para el sistema RADAR. Tu tarea es resumir la nota de una llamada en puntos clave concisos en español.'
    },
    {
      role: 'user',
      content: `Resume esta llamada: "${text}"`
    }
  ];

  return await callGitHubModel(messages);
};

type WeeklyReportResult = {
  title: string;
  summary: string;
  highlights: string[];
  risks: string[];
  actions: string[];
  reportSuggestions: string[];
  model?: string;
};

export const generateWeeklyReportFromData = async (dataset: any): Promise<WeeklyReportResult> => {
  const fallback: WeeklyReportResult = {
    title: `Reporte Semanal RADAR (${dataset?.period?.weekStart || ''} al ${dataset?.period?.weekEnd || ''})`,
    summary: 'Se genero un resumen semanal con metricas de ordenes, reclamos, llamadas y alertas internas. Se recomienda seguimiento de cuellos de botella y calidad.',
    highlights: [
      `Ordenes semana: ${dataset?.kpis?.ordersCurrent || 0} (${dataset?.kpis?.ordersGrowthPct || 0}% vs semana anterior).`,
      `Ingresos semana: $${dataset?.kpis?.revenueCurrent || 0} (${dataset?.kpis?.revenueGrowthPct || 0}% vs semana anterior).`,
      `Reclamos creados/resueltos: ${dataset?.kpis?.claimsCreated || 0}/${dataset?.kpis?.claimsResolved || 0}.`
    ],
    risks: [
      `Reclamos abiertos actuales: ${dataset?.kpis?.claimsOpen || 0}.`,
      `Alertas no leidas: ${dataset?.kpis?.notificationsUnread || 0}.`
    ],
    actions: [
      'Auditar estados de orden con mayor acumulacion y definir SLA por etapa.',
      'Priorizar resolucion de reclamos pendientes con antiguedad mayor a 7 dias.',
      'Cruzar llamadas tipo reclamo vs productos para acciones preventivas de calidad.'
    ],
    reportSuggestions: [
      'Reporte de cumplimiento de SLA por estado de orden (semanal).',
      'Reporte de tendencia de reclamos por marca y tipo de producto (semanal).',
      'Reporte de conversion de llamadas a ordenes por operador (semanal).',
      'Reporte de edad de backlog de ordenes y reclamos (semanal).',
      'Reporte de efectividad de contacto al cliente y respuesta (semanal).'
    ],
    model: MODEL_ID,
  };

  if (!GITHUB_TOKEN) {
    return fallback;
  }

  const messages = [
    {
      role: 'system',
      content: 'Eres un analista senior de inteligencia operacional para RADAR. Debes generar un reporte ejecutivo semanal en espanol, concreto, accionable y centrado en operaciones internas. Responde SOLO JSON valido con esta estructura exacta: {"title":"...","summary":"...","highlights":["..."],"risks":["..."],"actions":["..."],"reportSuggestions":["..."]}. Reglas: highlights=3 items, risks=3 items, actions=4 items, reportSuggestions=6 items. Sin markdown.'
    },
    {
      role: 'user',
      content: `Analiza este dataset semanal y genera el reporte: ${JSON.stringify(dataset)}`
    }
  ];

  try {
    const responseText = await callGitHubModel(messages);
    const jsonStr = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    return {
      title: parsed.title || fallback.title,
      summary: parsed.summary || fallback.summary,
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 3) : fallback.highlights,
      risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3) : fallback.risks,
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 4) : fallback.actions,
      reportSuggestions: Array.isArray(parsed.reportSuggestions)
        ? parsed.reportSuggestions.slice(0, 6)
        : fallback.reportSuggestions,
      model: MODEL_ID,
    };
  } catch (error: any) {
    if (!isCooldownError(error)) {
      console.error('Error in weekly AI report:', error.message);
    }
    return fallback;
  }
};

export const generateWeeklyDeliveriesReportFromData = async (dataset: any): Promise<WeeklyReportResult> => {
  const fallback: WeeklyReportResult = {
    title: `Reporte de Entregas Semanal (${dataset?.period?.weekStart || ''} al ${dataset?.period?.weekEnd || ''})`,
    summary: 'Se genero un resumen semanal de entregas con foco en cumplimiento operativo y rendimiento financiero por entrega.',
    highlights: [
      `Entregas realizadas: ${dataset?.kpis?.deliveredCount || 0}.`,
      `Ingresos por entregas: $${dataset?.kpis?.deliveredRevenue || 0}.`,
      `Promedio por entrega: $${dataset?.kpis?.avgTicket || 0}.`
    ],
    risks: [
      `Saldo pendiente total en entregas: $${dataset?.kpis?.pendingBalance || 0}.`,
      `Entregas con saldo pendiente: ${dataset?.kpis?.deliveriesWithPending || 0}.`,
      `Entregas sin fecha valida registrada: ${dataset?.kpis?.invalidDeliveryDateCount || 0}.`
    ],
    actions: [
      'Revisar entregas con saldo pendiente y priorizar su cierre de cobro.',
      'Auditar metodo de pago con mayor monto para detectar mejoras de flujo.',
      'Estandarizar checklist de entrega y evidencia para mecanicos y despachadores.',
      'Comparar tiempo entrega por tipo de producto para detectar retrasos.'
    ],
    reportSuggestions: [
      'Reporte de entregas por despachador y cumplimiento diario.',
      'Reporte de entregas con saldo pendiente por antiguedad.',
      'Reporte de ticket promedio por marca y tipo de producto.',
      'Reporte de entregas con incidencia post-entrega en 7 dias.',
      'Reporte de cumplimiento de fecha prometida vs fecha real.',
      'Reporte de metodos de pago en entregas y riesgo de cobranza.'
    ],
    model: MODEL_ID,
  };

  if (!GITHUB_TOKEN) {
    return fallback;
  }

  const messages = [
    {
      role: 'system',
      content: 'Eres un analista senior de operaciones y finanzas para RADAR. Debes generar un reporte semanal enfocado en ENTREGAS, detalle operativo y detalle financiero util para mecanicos y despachadores. Responde SOLO JSON valido con esta estructura exacta: {"title":"...","summary":"...","highlights":["..."],"risks":["..."],"actions":["..."],"reportSuggestions":["..."]}. Reglas: highlights=3 items, risks=3 items, actions=4 items, reportSuggestions=6 items. Sin markdown.'
    },
    {
      role: 'user',
      content: `Analiza este dataset semanal de entregas y genera el reporte: ${JSON.stringify(dataset)}`
    }
  ];

  try {
    const responseText = await callGitHubModel(messages);
    const jsonStr = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    return {
      title: parsed.title || fallback.title,
      summary: parsed.summary || fallback.summary,
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 3) : fallback.highlights,
      risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3) : fallback.risks,
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 4) : fallback.actions,
      reportSuggestions: Array.isArray(parsed.reportSuggestions)
        ? parsed.reportSuggestions.slice(0, 6)
        : fallback.reportSuggestions,
      model: MODEL_ID,
    };
  } catch (error: any) {
    if (!isCooldownError(error)) {
      console.error('Error in weekly deliveries AI report:', error.message);
    }
    return fallback;
  }
};

export const generateStatusRequestReportFromData = async (dataset: any): Promise<WeeklyReportResult> => {
  const fallback: WeeklyReportResult = {
    title: `Reporte de Solicitud de Estatus (${dataset?.period?.weekStart || ''} al ${dataset?.period?.weekEnd || ''})`,
    summary: 'Se genero un reporte para solicitar actualizacion de estatus a las ordenes activas en Pagado y En Preparacion, con foco en seguimiento operativo inmediato.',
    highlights: [
      `Ordenes pendientes de estatus: ${dataset?.kpis?.trackedOrders || 0}.`,
      `Ordenes en Pagado: ${dataset?.kpis?.paidOrders || 0}.`,
      `Ordenes en En Preparacion: ${dataset?.kpis?.preparingOrders || 0}.`
    ],
    risks: [
      `Monto comprometido en espera de estatus: $${dataset?.kpis?.trackedRevenue || 0}.`,
      `Orden mas antigua pendiente desde: ${dataset?.kpis?.oldestOrderDate || 'N/A'}.`,
      `Casos sin movimiento reciente requieren verificacion manual con el encargado.`
    ],
    actions: [
      'Solicitar actualizacion de estatus a todas las ordenes listadas en este reporte.',
      'Priorizar las ordenes mas antiguas y de mayor monto para seguimiento inmediato.',
      'Verificar con mecanicos disponibilidad real de piezas y avance tecnico.',
      'Confirmar con despacho las ordenes listas para siguiente etapa y documentar respuesta.'
    ],
    reportSuggestions: [
      'Reporte de antiguedad de ordenes pagadas sin avance.',
      'Reporte de ordenes en preparacion por mecanico o responsable.',
      'Reporte de backlog operativo por tipo de producto.',
      'Reporte de tiempo promedio entre Pagado y Entregado.',
      'Reporte de seguimiento de promesas de entrega por cliente.',
      'Reporte de ordenes con mayor monto pendientes de actualizacion.'
    ],
    model: MODEL_ID,
  };

  if (!GITHUB_TOKEN) {
    return fallback;
  }

  const messages = [
    {
      role: 'system',
      content: 'Eres un coordinador senior de operaciones para RADAR. Debes generar un reporte de solicitud de estatus para encargados internos. SOLO debes enfocarte en ordenes con estado Pagado o En Preparacion. El reporte debe ayudar a pedir actualizacion de estatus con contexto completo de la orden. Responde SOLO JSON valido con esta estructura exacta: {"title":"...","summary":"...","highlights":["..."],"risks":["..."],"actions":["..."],"reportSuggestions":["..."]}. Reglas: highlights=3 items, risks=3 items, actions=4 items, reportSuggestions=6 items. Sin markdown.'
    },
    {
      role: 'user',
      content: `Analiza este dataset de solicitud de estatus y genera el reporte: ${JSON.stringify(dataset)}`
    }
  ];

  try {
    const responseText = await callGitHubModel(messages);
    const jsonStr = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    return {
      title: parsed.title || fallback.title,
      summary: parsed.summary || fallback.summary,
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 3) : fallback.highlights,
      risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3) : fallback.risks,
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 4) : fallback.actions,
      reportSuggestions: Array.isArray(parsed.reportSuggestions)
        ? parsed.reportSuggestions.slice(0, 6)
        : fallback.reportSuggestions,
      model: MODEL_ID,
    };
  } catch (error: any) {
    if (!isCooldownError(error)) {
      console.error('Error in status request AI report:', error.message);
    }
    return fallback;
  }
};

export const generateNotificationMessage = async (
  type: string, 
  data: any, 
  specialist: SpecialistType = 'system'
): Promise<{ title: string, message: string, specialist: SpecialistType }> => {

  if (!GITHUB_TOKEN) {
    return { title: 'Atención Requerida', message: `Evento detectado: ${type}. Revisa el sistema.`, specialist };
  }

  const personaPrompt = SPECIALIST_PERSONAS[specialist] || SPECIALIST_PERSONAS.system;

  const messages = [
    {
      role: 'system',
      content: `${personaPrompt} Genera un titulo corto (max 50 car) y mensaje (max 200 car) en espanol. Estas alertas son EXCLUSIVAMENTE para uso interno del equipo operador de RADAR. Nunca escribas como si hablaras con el cliente. Nunca uses saludos como Hola, Estimado/a, ni frases como "te mantendremos informado" o "agradecemos tu paciencia". Redacta como resumen operativo o accion recomendada para el equipo interno. Si ayuda, identifica el caso por el nombre del cliente o el codigo de orden, pero siempre en tercera persona y con enfoque interno. Responde SOLO en JSON: { "title": "...", "message": "..." }`
    },
    {
      role: 'user',
      content: `Tipo de Alerta: ${type}, Datos del Contexto: ${JSON.stringify(data)}`
    }
  ];

  try {
    const responseText = await callGitHubModel(messages);
    const jsonStr = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(jsonStr);
    return {
      ...result,
      specialist // Pass through for UI usage
    } as any;
  } catch (error: any) {
    if (!isCooldownError(error)) {
      console.error('Error in AI Notification:', error.message);
    }
    return { title: 'Alerta Operativa', message: `Se detecto un evento de tipo ${type}. Revisar el caso en RADAR.`, specialist };
  }
};

