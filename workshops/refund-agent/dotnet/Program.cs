using Veriproof.Sdk.Core;

await using var vp = Veriproof.Sdk.Core.Veriproof.FromEnvironment(new VeriproofOptions());
var order = new { order_id = "TEST-40", amount = 40 };
var result = await vp.GovernAsync("refund.issue", order, (call, token) =>
{
    token.ThrowIfCancellationRequested();
    // Only this callback simulates the payment. No money moves.
    return Task.FromResult(new { refund_id = $"SIM-{call.Input.order_id}" });
}, new GovernOptions
{
    Facts = new Dictionary<string, object?> { ["refund_amount"] = order.amount } // US dollars
});
Console.WriteLine($"Status: {result.Status.ToString().ToLowerInvariant()}");
Console.WriteLine($"Session ID: {result.SessionId}");
