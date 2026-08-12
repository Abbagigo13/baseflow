import { useEffect, useState } from "react";
import {
  BrowserProvider,
  Contract,
  Interface,
  parseUnits,
  concat,
  formatUnits,
} from "ethers";
import { Attribution } from "ox/erc8021";

import {
  USDC_ADDRESS,
  USDC_DECIMALS,
  ERC20_ABI,
  MARKETPLACE_ADDRESS,
  MARKETPLACE_ABI,
  BUILDER_CODE,
} from "../lib/chain";

function ServiceRow({ service, selected, onSelect }) {
  return (
    <button
      onClick={() => onSelect(service)}
      className={`service-row ${
        selected?.id === service.id ? "selected" : ""
      }`}
    >
      <span className="service-id mono">
        #{service.id}
      </span>

      <span className="service-name-col">
        <span className="service-name">
          {service.name}
        </span>

        <span className="service-provider mono">
          {service.provider}
        </span>
      </span>

      <span className="service-wallet mono col-hide-sm">
        {service.provider}
      </span>

      <span className="service-eta mono col-hide-sm">
        On-chain
      </span>

      <span className="price-col">
        {service.recommended && (
          <span className="badge-best">
            Best
          </span>
        )}

        <span className="service-price mono">
          ${service.price.toFixed(2)}
        </span>
      </span>
    </button>
  );
}

export default function Demo({ address }) {
  const [query, setQuery] = useState(
    "Analyze this CSV and summarize the most important trends."
  );

  const [services, setServices] = useState([]);

  const [loadingServices, setLoadingServices] =
    useState(false);

  const [serviceError, setServiceError] =
    useState(null);

  const [selected, setSelected] =
    useState(null);

  const [status, setStatus] =
    useState(null);

  const [txHash, setTxHash] =
    useState(null);

  const [txError, setTxError] =
    useState(null);

  const [requestId, setRequestId] =
    useState(null);

  const [earnings, setEarnings] =
    useState("0");

  const [loadingEarnings, setLoadingEarnings] =
    useState(false);

  // --------------------------------------------------
  // Create read-only provider
  // --------------------------------------------------

  const getBrowserProvider = () => {
    if (!window.ethereum) {
      throw new Error(
        "No wallet detected."
      );
    }

    return new BrowserProvider(
      window.ethereum
    );
  };

  // --------------------------------------------------
  // Load services directly from contract
  // --------------------------------------------------

  const loadServices = async () => {
    if (
      !MARKETPLACE_ADDRESS ||
      !window.ethereum
    ) {
      return;
    }

    try {
      setLoadingServices(true);
      setServiceError(null);

      const provider =
        getBrowserProvider();

      const network =
        await provider.getNetwork();

      if (network.chainId !== 8453n) {
        throw new Error(
          "Please switch your wallet to Base Mainnet."
        );
      }

      const contract =
        new Contract(
          MARKETPLACE_ADDRESS,
          MARKETPLACE_ABI,
          provider
        );

      const count =
        await contract.getServiceCount();

      if (count === 0n) {
        setServices([]);
        return;
      }

      const result =
        await contract.getServices(
          1,
          Number(count)
        );

      const formatted =
        result
          .map((service, index) => ({
            id: String(index + 1),
            name: service.name,
            provider: service.provider,
            price: Number(
              formatUnits(
                service.price,
                USDC_DECIMALS
              )
            ),
            priceUnits: service.price,
            active: service.active,
            eta: "On-chain",
          }))
          .filter(
            (service) =>
              service.active
          );

      // Cheapest active service becomes recommended.
      if (formatted.length > 0) {
        const cheapest =
          formatted.reduce(
            (lowest, current) =>
              current.price <
              lowest.price
                ? current
                : lowest
          );

        const withRecommendation =
          formatted.map(
            (service) => ({
              ...service,
              recommended:
                service.id ===
                cheapest.id,
            })
          );

        setServices(
          withRecommendation
        );

        setSelected(
          (previous) => {
            if (!previous) {
              return (
                withRecommendation.find(
                  (s) =>
                    s.recommended
                ) ||
                withRecommendation[0]
              );
            }

            return (
              withRecommendation.find(
                (s) =>
                  s.id === previous.id
              ) ||
              withRecommendation[0]
            );
          }
        );
      } else {
        setServices([]);
        setSelected(null);
      }
    } catch (error) {
      console.error(
        "Failed to load services:",
        error
      );

      setServiceError(
        error.shortMessage ||
          error.reason ||
          error.message ||
          "Failed to load on-chain services."
      );
    } finally {
      setLoadingServices(false);
    }
  };

  // --------------------------------------------------
  // Load provider earnings
  // --------------------------------------------------

  const loadEarnings = async () => {
    if (
      !address ||
      !MARKETPLACE_ADDRESS ||
      !window.ethereum
    ) {
      setEarnings("0");
      return;
    }

    try {
      setLoadingEarnings(true);

      const provider =
        getBrowserProvider();

      const network =
        await provider.getNetwork();

      if (network.chainId !== 8453n) {
        setEarnings("0");
        return;
      }

      const contract =
        new Contract(
          MARKETPLACE_ADDRESS,
          MARKETPLACE_ABI,
          provider
        );

      const amount =
        await contract.earnings(
          address
        );

      setEarnings(
        formatUnits(
          amount,
          USDC_DECIMALS
        )
      );
    } catch (error) {
      console.error(
        "Failed to load earnings:",
        error
      );

      setEarnings("0");
    } finally {
      setLoadingEarnings(false);
    }
  };

  // --------------------------------------------------
  // Load everything when wallet changes
  // --------------------------------------------------

  useEffect(() => {
    loadServices();
    loadEarnings();
  }, [address]);

  // --------------------------------------------------
  // Wallet / chain listener
  // --------------------------------------------------

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged =
      () => {
        loadServices();
        loadEarnings();
      };

    const handleChainChanged =
      () => {
        window.location.reload();
      };

    window.ethereum.on(
      "accountsChanged",
      handleAccountsChanged
    );

    window.ethereum.on(
      "chainChanged",
      handleChainChanged
    );

    return () => {
      window.ethereum.removeListener(
        "accountsChanged",
        handleAccountsChanged
      );

      window.ethereum.removeListener(
        "chainChanged",
        handleChainChanged
      );
    };
  }, []);

  // --------------------------------------------------
  // Agent search
  // --------------------------------------------------

  const runAgent = () => {
    if (services.length === 0) {
      return;
    }

    const cheapest =
      services.reduce(
        (lowest, current) =>
          current.price <
          lowest.price
            ? current
            : lowest
      );

    setSelected(cheapest);

    setStatus(null);
    setTxHash(null);
    setTxError(null);
    setRequestId(null);
  };

  // --------------------------------------------------
  // Builder Code transaction helper
  // --------------------------------------------------

  const sendWithAttribution = async (
    signer,
    to,
    abi,
    method,
    args
  ) => {
    const iface =
      new Interface(abi);

    const callData =
      iface.encodeFunctionData(
        method,
        args
      );

    const dataSuffix =
      BUILDER_CODE
        ? Attribution.toDataSuffix({
            codes: [BUILDER_CODE],
          })
        : null;

    const data = dataSuffix
      ? concat([
          callData,
          dataSuffix,
        ])
      : callData;

    return signer.sendTransaction({
      to,
      data,
    });
  };

  // --------------------------------------------------
  // Approve + escrow payment
  // --------------------------------------------------

  const approve = async () => {
    if (!address || !selected) {
      return;
    }

    setStatus("approving");
    setTxError(null);
    setTxHash(null);
    setRequestId(null);

    try {
      if (!MARKETPLACE_ADDRESS) {
        throw new Error(
          "Marketplace contract address is not configured."
        );
      }

      const browserProvider =
        getBrowserProvider();

      const network =
        await browserProvider.getNetwork();

      if (network.chainId !== 8453n) {
        throw new Error(
          "Please switch your wallet to Base Mainnet."
        );
      }

      const signer =
        await browserProvider.getSigner();

      const amount =
        selected.priceUnits;

      // ----------------------------------------------
      // STEP 1 — Approve USDC
      // ----------------------------------------------

      const approveTx =
        await sendWithAttribution(
          signer,
          USDC_ADDRESS,
          ERC20_ABI,
          "approve",
          [
            MARKETPLACE_ADDRESS,
            amount,
          ]
        );

      setTxHash(
        approveTx.hash
      );

      await approveTx.wait();

      // ----------------------------------------------
      // STEP 2 — Pay for service
      // ----------------------------------------------

      setStatus("escrowing");

      const serviceId =
        Number(selected.id);

      const paymentTx =
        await sendWithAttribution(
          signer,
          MARKETPLACE_ADDRESS,
          MARKETPLACE_ABI,
          "payForService",
          [
            serviceId,
            amount,
          ]
        );

      setTxHash(
        paymentTx.hash
      );

      const receipt =
        await paymentTx.wait();

      // ----------------------------------------------
      // Parse PaymentEscrowed event
      // ----------------------------------------------

      try {
        const marketplaceInterface =
          new Interface(
            MARKETPLACE_ABI
          );

        for (
          const log of receipt.logs
        ) {
          try {
            const parsed =
              marketplaceInterface.parseLog(
                log
              );

            if (
              parsed &&
              parsed.name ===
                "PaymentEscrowed"
            ) {
              setRequestId(
                parsed.args.requestId.toString()
              );

              break;
            }
          } catch {
            // Ignore unrelated logs.
          }
        }
      } catch {
        console.warn(
          "Could not parse PaymentEscrowed event."
        );
      }

      setStatus("escrowed");

      await loadEarnings();

    } catch (error) {
      console.error(error);

      setTxError(
        error.shortMessage ||
          error.reason ||
          error.message?.slice(
            0,
            180
          ) ||
          "Transaction failed"
      );

      setStatus(null);
    }
  };

  // --------------------------------------------------
  // Confirm delivery
  // --------------------------------------------------

  const confirmDelivery = async () => {
    if (
      !address ||
      !requestId
    ) {
      return;
    }

    setStatus("confirming");
    setTxError(null);

    try {
      const browserProvider =
        getBrowserProvider();

      const network =
        await browserProvider.getNetwork();

      if (network.chainId !== 8453n) {
        throw new Error(
          "Please switch your wallet to Base Mainnet."
        );
      }

      const signer =
        await browserProvider.getSigner();

      const tx =
        await sendWithAttribution(
          signer,
          MARKETPLACE_ADDRESS,
          MARKETPLACE_ABI,
          "confirmDelivery",
          [requestId]
        );

      setTxHash(
        tx.hash
      );

      await tx.wait();

      setStatus("completed");

      await loadEarnings();

    } catch (error) {
      console.error(error);

      setTxError(
        error.shortMessage ||
          error.reason ||
          error.message?.slice(
            0,
            180
          ) ||
          "Confirmation failed"
      );

      setStatus("escrowed");
    }
  };

  // --------------------------------------------------
  // Withdraw provider earnings
  // --------------------------------------------------

  const withdrawEarnings =
    async () => {
      if (!address) return;

      setStatus("withdrawing");
      setTxError(null);
      setTxHash(null);

      try {
        const browserProvider =
          getBrowserProvider();

        const network =
          await browserProvider.getNetwork();

        if (
          network.chainId !== 8453n
        ) {
          throw new Error(
            "Please switch your wallet to Base Mainnet."
          );
        }

        const signer =
          await browserProvider.getSigner();

        const contract =
          new Contract(
            MARKETPLACE_ADDRESS,
            MARKETPLACE_ABI,
            browserProvider
          );

        const currentEarnings =
          await contract.earnings(
            address
          );

        if (
          currentEarnings === 0n
        ) {
          throw new Error(
            "This wallet has no provider earnings."
          );
        }

        const tx =
          await sendWithAttribution(
            signer,
            MARKETPLACE_ADDRESS,
            MARKETPLACE_ABI,
            "withdrawEarnings",
            []
          );

        setTxHash(
          tx.hash
        );

        await tx.wait();

        await loadEarnings();

        setStatus("withdrawn");

      } catch (error) {
        console.error(error);

        setTxError(
          error.shortMessage ||
            error.reason ||
            error.message?.slice(
              0,
              180
            ) ||
            "Withdrawal failed"
        );

        setStatus(null);

        await loadEarnings();
      }
    };

  const earningsAmount =
    Number(earnings);

  return (
    <section
      id="demo"
      className="demo-section"
    >
      <div className="demo-inner">

        {/* ------------------------------------------ */}
        {/* HEADER */}
        {/* ------------------------------------------ */}

        <div className="section-heading">

          <span className="section-eyebrow mono">
            Live demo
          </span>

          <h2 className="section-title">
            AI services, settled
            on Base.
          </h2>

          <p className="section-sub">
            Discover live services,
            escrow USDC, confirm
            delivery, and settle
            provider earnings
            on-chain.
          </p>

        </div>

        {/* ------------------------------------------ */}
        {/* PROVIDER EARNINGS */}
        {/* ------------------------------------------ */}

        {address && (
          <div
            className="reco-card"
            style={{
              marginBottom:
                "1.5rem",
            }}
          >

            <div className="reco-top">

              <div>

                <div className="reco-label mono">
                  Provider earnings
                </div>

                <div className="reco-name">
                  {loadingEarnings
                    ? "Loading…"
                    : `${earningsAmount.toFixed(
                        2
                      )} USDC`}
                </div>

                <div className="reco-detail mono">
                  On-chain earnings
                </div>

              </div>

              <div className="reco-action">

                {earningsAmount >
                0 ? (

                  <button
                    onClick={
                      withdrawEarnings
                    }
                    disabled={
                      status ===
                      "withdrawing"
                    }
                    className="btn-approve mono"
                  >
                    {status ===
                    "withdrawing"
                      ? "Withdrawing…"
                      : `Withdraw ${earningsAmount.toFixed(
                          2
                        )} USDC`}
                  </button>

                ) : (

                  <span className="mono">
                    No earnings
                  </span>

                )}

              </div>

            </div>

          </div>
        )}

        {/* ------------------------------------------ */}
        {/* REQUEST */}
        {/* ------------------------------------------ */}

        <div className="field-block">

          <label className="field-label mono">
            Request
          </label>

          <div className="field-row">

            <input
              value={query}
              onChange={(e) =>
                setQuery(
                  e.target.value
                )
              }
              className="text-input"
            />

            <button
              onClick={
                runAgent
              }
              className="btn-find mono"
              disabled={
                loadingServices ||
                services.length === 0
              }
            >
              {loadingServices
                ? "Loading services…"
                : "Find services →"}
            </button>

          </div>

        </div>

        {/* ------------------------------------------ */}
        {/* ON-CHAIN SERVICES */}
        {/* ------------------------------------------ */}

        <div className="orderbook-section">

          <div className="orderbook-heading">

            <span className="orderbook-label mono">
              On-chain matching
              providers
            </span>

            <span className="orderbook-count mono">
              {services.length} live
            </span>

          </div>

          {serviceError && (
            <div
              className="error-box mono"
              style={{
                marginBottom:
                  "1rem",
              }}
            >
              {serviceError}
            </div>
          )}

          {!loadingServices &&
            services.length ===
              0 &&
            !serviceError && (
              <div className="mono">
                No active services
                registered yet.
              </div>
            )}

          {loadingServices ? (

            <div className="mono">
              Reading services
              from Base Mainnet…
            </div>

          ) : (

            <div className="orderbook">

              <div className="orderbook-header mono">

                <span>#</span>

                <span>
                  Service
                </span>

                <span className="col-hide-sm">
                  Provider
                </span>

                <span className="col-hide-sm">
                  Status
                </span>

                <span
                  style={{
                    textAlign:
                      "right",
                  }}
                >
                  Price
                </span>

              </div>

              {services.map(
                (service) => (
                  <ServiceRow
                    key={
                      service.id
                    }
                    service={
                      service
                    }
                    selected={
                      selected
                    }
                    onSelect={
                      setSelected
                    }
                  />
                )
              )}

            </div>

          )}

        </div>

        {/* ------------------------------------------ */}
        {/* SELECTED SERVICE */}
        {/* ------------------------------------------ */}

        {selected && (

          <div className="reco-card">

            <div className="reco-top">

              <div>

                <div className="reco-label mono">
                  Agent recommendation
                </div>

                <div className="reco-name">
                  {selected.name}
                </div>

                <div className="reco-detail mono">
                  Provider:{" "}
                  {selected.provider}
                </div>

              </div>

              <div className="reco-price">

                <div className="reco-price-value mono">
                  $
                  {selected.price.toFixed(
                    2
                  )}
                </div>

                <div className="reco-price-unit mono">
                  USDC
                </div>

              </div>

            </div>

            <div className="reco-action">

              {txError && (
                <div
                  className="error-box mono"
                  style={{
                    marginBottom:
                      "0.75rem",
                  }}
                >
                  {txError}
                </div>
              )}

              {/* -------------------------------- */}
              {/* WITHDRAWN */}
              {/* -------------------------------- */}

              {status ===
              "withdrawn" ? (

                <div className="settled-box">

                  <span className="settled-row">

                    <span className="settled-dot" />

                    Provider earnings
                    withdrawn on
                    Base Mainnet

                  </span>

                  {txHash && (
                    <a
                      href={`https://basescan.org/tx/${txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tx-link"
                    >
                      View withdrawal
                      transaction ↗
                    </a>
                  )}

                </div>

              /* -------------------------------- */
              /* COMPLETED */
              /* -------------------------------- */

              ) : status ===
                "completed" ? (

                <div className="settled-box">

                  <span className="settled-row">

                    <span className="settled-dot" />

                    Delivery confirmed.
                    Earnings credited
                    to provider.

                  </span>

                  {requestId && (
                    <div className="mono">
                      Request #
                      {requestId}
                    </div>
                  )}

                  {txHash && (
                    <a
                      href={`https://basescan.org/tx/${txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tx-link"
                    >
                      View transaction ↗
                    </a>
                  )}

                </div>

              /* -------------------------------- */
              /* ESCROWED */
              /* -------------------------------- */

              ) : status ===
                "escrowed" ? (

                <div>

                  <div className="settled-box">

                    <span className="settled-row">

                      <span className="settled-dot" />

                      Payment escrowed
                      on Base Mainnet

                    </span>

                    {requestId && (
                      <div className="mono">
                        Request #
                        {requestId}
                      </div>
                    )}

                    {txHash && (
                      <a
                        href={`https://basescan.org/tx/${txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="tx-link"
                      >
                        View escrow
                        transaction ↗
                      </a>
                    )}

                  </div>

                  <button
                    onClick={
                      confirmDelivery
                    }
                    disabled={
                      !address
                    }
                    className="btn-approve mono"
                    style={{
                      marginTop:
                        "0.75rem",
                    }}
                  >
                    Confirm delivery
                  </button>

                </div>

              /* -------------------------------- */
              /* CONFIRMING */
              /* -------------------------------- */

              ) : status ===
                "confirming" ? (

                <button
                  disabled
                  className="btn-approve mono"
                >
                  Confirming delivery…
                </button>

              /* -------------------------------- */
              /* DEFAULT PAYMENT */
              /* -------------------------------- */

              ) : (

                <button
                  onClick={
                    approve
                  }
                  disabled={
                    !address ||
                    status ===
                      "approving" ||
                    status ===
                      "escrowing"
                  }
                  className="btn-approve mono"
                >
                  {status ===
                  "approving"
                    ? "Approving USDC…"
                    : status ===
                      "escrowing"
                    ? "Escrowing payment…"
                    : address
                    ? `Approve & pay $${selected.price.toFixed(
                        2
                      )} USDC`
                    : "Connect wallet to pay"}
                </button>

              )}

            </div>

          </div>

        )}

      </div>
    </section>
  );
}