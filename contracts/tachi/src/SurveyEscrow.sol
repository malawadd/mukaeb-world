// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface ISurveyToken {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract SurveyEscrow {
    enum Status { Missing, Funded, Released, Refunded }

    struct Job {
        address payer;
        address courier;
        address verifier;
        uint64 expires;
        uint256 amount;
        bytes32 sealProof;
        Status status;
    }

    error InvalidJob();
    error WrongActor();
    error WrongSeals();
    error WrongTime();
    error TransferFailed();

    event Funded(bytes32 indexed id, address indexed payer, address indexed courier, uint256 amount, uint64 expires);
    event Released(bytes32 indexed id, address indexed courier, uint256 amount);
    event Refunded(bytes32 indexed id, address indexed payer, uint256 amount);

    ISurveyToken public immutable token;
    mapping(bytes32 => Job) public jobs;

    constructor(ISurveyToken token_) {
        if (address(token_).code.length == 0) revert InvalidJob();
        token = token_;
    }

    function fund(bytes32 id, address courier, address verifier, uint256 amount, uint64 expires, bytes32 sealProof) external {
        if (id == bytes32(0) || amount == 0 || sealProof == bytes32(0) || jobs[id].status != Status.Missing) revert InvalidJob();
        if (courier == address(0) || verifier == address(0) || msg.sender == courier || msg.sender == verifier || courier == verifier) {
            revert WrongActor();
        }
        if (expires <= block.timestamp) revert WrongTime();
        jobs[id] = Job(msg.sender, courier, verifier, expires, amount, sealProof, Status.Funded);
        uint256 balanceBefore = token.balanceOf(address(this));
        if (!token.transferFrom(msg.sender, address(this), amount) || token.balanceOf(address(this)) != balanceBefore + amount) {
            revert TransferFailed();
        }
        emit Funded(id, msg.sender, courier, amount, expires);
    }

    function release(bytes32 id, bytes32 sealProof) external {
        Job storage job = jobs[id];
        if (job.status != Status.Funded) revert InvalidJob();
        if (msg.sender != job.verifier) revert WrongActor();
        if (sealProof != job.sealProof) revert WrongSeals();
        if (block.timestamp >= job.expires) revert WrongTime();
        job.status = Status.Released;
        if (!token.transfer(job.courier, job.amount)) revert TransferFailed();
        emit Released(id, job.courier, job.amount);
    }

    function refund(bytes32 id) external {
        Job storage job = jobs[id];
        if (job.status != Status.Funded) revert InvalidJob();
        if (msg.sender != job.payer) revert WrongActor();
        if (block.timestamp < job.expires) revert WrongTime();
        job.status = Status.Refunded;
        if (!token.transfer(job.payer, job.amount)) revert TransferFailed();
        emit Refunded(id, job.payer, job.amount);
    }
}
