import { ResendMailTransport } from './resend-mail-transport';

const message = {
  to: 'buyer@example.com',
  subject: 'Alert',
  text: 'Body',
  idempotencyKey: 'test/1',
};

describe('ResendMailTransport', () => {
  const fetchImpl = jest.fn<
    ReturnType<typeof fetch>,
    Parameters<typeof fetch>
  >();
  const transport = new ResendMailTransport(
    'test-key',
    'alerts@example.com',
    fetchImpl,
  );

  it('sends plain text with the caller-provided idempotency key', async () => {
    fetchImpl.mockResolvedValueOnce(Response.json({ id: 'accepted' }));
    await expect(transport.send(message)).resolves.toEqual({
      providerMessageId: 'accepted',
    });
    expect(fetchImpl).toHaveBeenLastCalledWith(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        redirect: 'error',
        signal: expect.any(AbortSignal) as unknown,
        headers: {
          Authorization: 'Bearer test-key',
          'Content-Type': 'application/json',
          'Idempotency-Key': 'test/1',
        },
        body: JSON.stringify({
          from: 'alerts@example.com',
          to: [message.to],
          subject: 'Alert',
          text: 'Body',
        }),
      },
    );
  });

  it.each([
    [429, 'rate_limit_exceeded', true],
    [503, 'server_error', true],
    [409, 'concurrent_idempotent_requests', true],
    [409, 'invalid_idempotent_request', false],
    [422, 'validation_error', false],
  ])(
    'classifies %i %s without exposing the provider response',
    async (status, name, retryable) => {
      fetchImpl.mockResolvedValueOnce(
        Response.json({ name, message: 'buyer@example.com' }, { status }),
      );
      await expect(transport.send(message)).rejects.toMatchObject({
        status,
        retryable,
        message: 'Mail provider did not confirm acceptance',
      });
    },
  );

  it('retries an ambiguous response with no accepted message ID', async () => {
    fetchImpl.mockResolvedValueOnce(Response.json({}));
    await expect(transport.send(message)).rejects.toMatchObject({
      retryable: true,
    });
  });

  it('retries network errors without exposing their details', async () => {
    fetchImpl.mockRejectedValueOnce(new Error('private network details'));
    await expect(transport.send(message)).rejects.toMatchObject({
      retryable: true,
      message: 'Mail provider did not confirm acceptance',
    });
  });

  it('aborts a stalled request and reports a retryable error', async () => {
    const controller = new AbortController();
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(controller.signal);
    try {
      fetchImpl.mockImplementationOnce(async (_url, options) => {
        const signal = options?.signal;
        if (!signal) throw new Error('Missing request signal');
        return new Promise<Response>((_resolve, reject) => {
          signal.addEventListener(
            'abort',
            () => reject(new DOMException('Timed out', 'TimeoutError')),
            { once: true },
          );
        });
      });
      const result = transport.send(message);
      controller.abort();
      await expect(result).rejects.toMatchObject({ retryable: true });
      expect(timeout).toHaveBeenCalledWith(10_000);
      expect(fetchImpl.mock.lastCall?.[1]?.signal).toBe(controller.signal);
    } finally {
      timeout.mockRestore();
    }
  });
});
