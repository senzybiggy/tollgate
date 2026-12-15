#![no_std]
//! TollRegistry — on-chain registry of paid API tolls for Tollgate.
//!
//! A toll owner registers an endpoint (identified by the SHA-256 hash of its
//! URL, so the URL itself need not be published) with a per-call `price` in
//! an `asset` (a Stellar Asset Contract / SEP-41 token address). When a
//! payment for that toll settles off the request path, the owner records a
//! receipt referencing the payment transaction by hash; totals accumulate
//! on-chain so anyone can audit how much a toll has earned.
//!
//! Note: this contract is a registry/ledger of receipts. It does not move
//! funds and does not itself verify that an external payment occurred —
//! `record_receipt` is authorised by the toll owner, who attests to the
//! payment identified by `tx_ref_hash`.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN, Env,
};

/// ~30 days of ledgers (5s/ledger), used for TTL extension.
const TTL_THRESHOLD: u32 = 100_000;
const TTL_EXTEND_TO: u32 = 518_400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    TollNotFound = 1,
    InvalidPrice = 2,
    InvalidAmount = 3,
    Overflow = 4,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Toll {
    pub owner: Address,
    /// SHA-256 hash of the endpoint URL.
    pub endpoint_hash: BytesN<32>,
    /// Price per call, in the smallest unit of `asset`.
    pub price: i128,
    /// Asset (SAC / SEP-41 contract) the price is denominated in.
    pub asset: Address,
    pub receipt_count: u64,
    pub total_earned: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    TollCount,
    Toll(u64),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TollRegistered {
    #[topic]
    pub toll_id: u64,
    pub owner: Address,
    pub endpoint_hash: BytesN<32>,
    pub price: i128,
    pub asset: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReceiptRecorded {
    #[topic]
    pub toll_id: u64,
    pub payer: Address,
    pub amount: i128,
    pub tx_ref_hash: BytesN<32>,
    pub receipt_count: u64,
    pub total_earned: i128,
}

#[contract]
pub struct TollRegistry;

#[contractimpl]
impl TollRegistry {
    /// Register a new toll. Returns the new toll id (ids start at 1).
    /// Authorised by `owner`.
    pub fn register_toll(
        env: Env,
        owner: Address,
        endpoint_hash: BytesN<32>,
        price: i128,
        asset: Address,
    ) -> Result<u64, Error> {
        owner.require_auth();
        if price <= 0 {
            return Err(Error::InvalidPrice);
        }

        let toll_id = Self::toll_count(env.clone()) + 1;
        let toll = Toll {
            owner: owner.clone(),
            endpoint_hash: endpoint_hash.clone(),
            price,
            asset: asset.clone(),
            receipt_count: 0,
            total_earned: 0,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Toll(toll_id), &toll);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Toll(toll_id), TTL_THRESHOLD, TTL_EXTEND_TO);
        env.storage().instance().set(&DataKey::TollCount, &toll_id);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);

        TollRegistered {
            toll_id,
            owner,
            endpoint_hash,
            price,
            asset,
        }
        .publish(&env);

        Ok(toll_id)
    }

    /// Record a settled payment against a toll. Authorised by the toll
    /// owner. Returns the toll's new receipt count.
    pub fn record_receipt(
        env: Env,
        toll_id: u64,
        payer: Address,
        amount: i128,
        tx_ref_hash: BytesN<32>,
    ) -> Result<u64, Error> {
        let mut toll = Self::load_toll(&env, toll_id)?;
        toll.owner.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        toll.total_earned = toll
            .total_earned
            .checked_add(amount)
            .ok_or(Error::Overflow)?;
        toll.receipt_count = toll.receipt_count.checked_add(1).ok_or(Error::Overflow)?;

        env.storage()
            .persistent()
            .set(&DataKey::Toll(toll_id), &toll);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Toll(toll_id), TTL_THRESHOLD, TTL_EXTEND_TO);

        ReceiptRecorded {
            toll_id,
            payer,
            amount,
            tx_ref_hash,
            receipt_count: toll.receipt_count,
            total_earned: toll.total_earned,
        }
        .publish(&env);

        Ok(toll.receipt_count)
    }

    pub fn get_toll(env: Env, toll_id: u64) -> Result<Toll, Error> {
        Self::load_toll(&env, toll_id)
    }

    pub fn toll_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::TollCount)
            .unwrap_or(0)
    }

    pub fn receipt_count(env: Env, toll_id: u64) -> Result<u64, Error> {
        Ok(Self::load_toll(&env, toll_id)?.receipt_count)
    }

    pub fn total_earned(env: Env, toll_id: u64) -> Result<i128, Error> {
        Ok(Self::load_toll(&env, toll_id)?.total_earned)
    }

    fn load_toll(env: &Env, toll_id: u64) -> Result<Toll, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Toll(toll_id))
            .ok_or(Error::TollNotFound)
    }
}

mod test;
