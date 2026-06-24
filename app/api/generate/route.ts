import { NextRequest } from 'next/server';
import { runOrchestrationPipeline, PipelineOptions } from '@/lib/pipeline/orchestrator';

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  // Extract client configuration keys and base URLs from incoming request headers
  const headersAdapter = {
    get: (name: string) => req.headers.get(name),
  };

  try {
    const body = await req.json();
    const {
      filePath,
      analysisProviderId,
      analysisModelId,
      generationProviderId,
      generationModelId,
      targetRatios,
    } = body;

    if (!filePath) {
      return new Response(
        JSON.stringify({ error: 'Missing source PSD file path (filePath)' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!targetRatios || !Array.isArray(targetRatios) || targetRatios.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Select at least one target aspect ratio.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Set up a streaming response for Server-Sent Events (SSE)
    const stream = new ReadableStream({
      async start(controller) {
        function sendEvent(status: string, message: string, data?: any) {
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ status, message, data })}\n\n`
              )
            );
          } catch (e) {
            console.error('Error writing to stream controller:', e);
          }
        }

        try {
          const pipelineOptions: PipelineOptions = {
            psdFilePath: filePath,
            analysisProviderId: analysisProviderId || 'google',
            analysisModelId: analysisModelId || 'gemini-1.5-flash',
            generationProviderId: generationProviderId || 'openai',
            generationModelId: generationModelId || 'gpt-image-2',
            targetRatios,
            headers: headersAdapter,
          };

          const result = await runOrchestrationPipeline(pipelineOptions, (progressMsg) => {
            sendEvent('progress', progressMsg);
          });

          sendEvent('complete', 'Pipeline succeeded!', result);
          controller.close();
        } catch (pipelineError: any) {
          console.error('[Generate Route] Pipeline failed:', pipelineError);
          sendEvent('error', pipelineError.message || 'Pipeline orchestration failed.');
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('[Generate Route] Parsing error:', error);
    return new Response(
      JSON.stringify({ error: `Failed to initiate generation: ${error.message || error}` }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Simulated update: feat: support dynamic aspect ratio generation endpoint

// Simulated update: feat: support dynamic aspect ratio generation endpoint
