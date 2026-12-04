# Uniswap test market

The default Sepolia pool uses WETH, test USDC, and the 0.30% fee tier. A native Sepolia gas balance is required for swapping. If the default signer is short of WETH, the backend wraps only the missing input, grants the exact approval when necessary, and submits the time-limited swap. The signed transaction uses the displayed minimum output. The receipt's actual token transfer determines whether the exchange completed.

Override the pool with `UNISWAP_TOKEN_IN`, `UNISWAP_TOKEN_OUT`, and `UNISWAP_POOL_FEE`. `UNISWAP_INPUT_PER_TILE` is the input token's integer base units for one tile. The default is `20000000000000` wei. An offer of ten tiles cleared the recipe minimum in the test below. Different pools can make a different offer appropriate. [Official Sepolia deployments](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments)

Live verification swapped 0.0002 WETH for 9.39756 test USDC with a minimum of 9.350572. [Swap transaction](https://sepolia.etherscan.io/tx/0x05a687cae18af2e0840d85593eb87d3b01420aedcd8bdc3585ff87435695a131)
