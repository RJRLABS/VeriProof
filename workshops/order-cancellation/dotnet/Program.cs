using Veriproof.Sdk.Core;
using Veriproof.Sdk.Core.Testing;

static async Task<(GovernedStatus, int)> Cancel(Veriproof.Sdk.Core.Veriproof vp)
{
    var order = new { order_id = "A17", refund_amount = 120 };
    var calls = 0;
    var result = await vp.GovernAsync("order.cancel", order, (call, token) =>
    {
        token.ThrowIfCancellationRequested();
        calls++;
        return Task.FromResult(new { cancelled = call.Input.order_id, refund = call.Input.refund_amount });
    }, new GovernOptions
    {
        Facts = new Dictionary<string, object?> { ["refund_amount"] = order.refund_amount }
    });
    Console.WriteLine($"Session: {result.SessionId}");
    Console.WriteLine($"{result.Status} | calls: {calls} | execution: {result.Execution} | receipt: {result.Value}");
    return (result.Status, calls);
}

if (args is ["--live"])
{
    await using var vp = Veriproof.Sdk.Core.Veriproof.FromEnvironment(new VeriproofOptions
    {
        AllowLoopbackHttp = Environment.GetEnvironmentVariable("VERIPROOF_ALLOW_LOOPBACK_HTTP") == "true"
    });
    await Cancel(vp);
    return;
}

foreach (var (decision, release, expected, calls) in new[]
{
    (PolicyAction.Allow, PolicyAction.Allow, GovernedStatus.Completed, 1),
    (PolicyAction.Transform, PolicyAction.Allow, GovernedStatus.Transformed, 1),
    (PolicyAction.Deny, PolicyAction.Allow, GovernedStatus.Blocked, 0),
    (PolicyAction.Escalate, PolicyAction.Allow, GovernedStatus.ReviewRequired, 0),
    (PolicyAction.Allow, PolicyAction.Deny, GovernedStatus.Blocked, 1)
})
{
    await using var local = new VeriproofTestHarness();
    if (decision == PolicyAction.Escalate) local.ReviewRequired();
    else if (decision == PolicyAction.Transform)
        local.RespondWith(TestPolicyDecision.Transform(new Dictionary<string, object?>
        {
            ["input"] = new { order_id = "A17", refund_amount = 90 }
        }));
    else local.RespondWith(new TestPolicyDecision(decision), new TestPolicyDecision(release));
    if (await Cancel(local.Veriproof) != (expected, calls))
        throw new InvalidOperationException($"Unexpected result for {decision}");
}
