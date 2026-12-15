#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, BytesN, Env};

fn setup() -> (Env, TollRegistryClient<'static>, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(TollRegistry, ());
    let client = TollRegistryClient::new(&env, &contract_id);
    let owner = Address::generate(&env);
    let asset = Address::generate(&env);
    (env, client, owner, asset)
}

#[test]
fn register_toll_assigns_ids_and_stores_fields() {
    let (env, client, owner, asset) = setup();
    let endpoint_hash = BytesN::from_array(&env, &[7u8; 32]);

    assert_eq!(client.toll_count(), 0);
    let id = client.register_toll(&owner, &endpoint_hash, &1_000_000, &asset);
    assert_eq!(id, 1);
    let id2 = client.register_toll(&owner, &endpoint_hash, &2_000_000, &asset);
    assert_eq!(id2, 2);
    assert_eq!(client.toll_count(), 2);

    let toll = client.get_toll(&id);
    assert_eq!(toll.owner, owner);
    assert_eq!(toll.endpoint_hash, endpoint_hash);
    assert_eq!(toll.price, 1_000_000);
    assert_eq!(toll.asset, asset);
    assert_eq!(toll.receipt_count, 0);
    assert_eq!(toll.total_earned, 0);
    assert_eq!(client.receipt_count(&id), 0);
    assert_eq!(client.total_earned(&id), 0);
}

#[test]
fn record_receipt_updates_totals() {
    let (env, client, owner, asset) = setup();
    let endpoint_hash = BytesN::from_array(&env, &[1u8; 32]);
    let payer = Address::generate(&env);
    let id = client.register_toll(&owner, &endpoint_hash, &500, &asset);

    let tx1 = BytesN::from_array(&env, &[2u8; 32]);
    assert_eq!(client.record_receipt(&id, &payer, &500, &tx1), 1);
    let tx2 = BytesN::from_array(&env, &[3u8; 32]);
    assert_eq!(client.record_receipt(&id, &payer, &500, &tx2), 2);

    assert_eq!(client.receipt_count(&id), 2);
    assert_eq!(client.total_earned(&id), 1_000);
    let toll = client.get_toll(&id);
    assert_eq!(toll.receipt_count, 2);
    assert_eq!(toll.total_earned, 1_000);
}

#[test]
fn unknown_toll_errors() {
    let (env, client, _owner, _asset) = setup();
    let payer = Address::generate(&env);
    let tx = BytesN::from_array(&env, &[9u8; 32]);

    assert_eq!(
        client.try_get_toll(&99),
        Err(Ok(Error::TollNotFound))
    );
    assert_eq!(
        client.try_receipt_count(&99),
        Err(Ok(Error::TollNotFound))
    );
    assert_eq!(
        client.try_total_earned(&99),
        Err(Ok(Error::TollNotFound))
    );
    assert_eq!(
        client.try_record_receipt(&99, &payer, &100, &tx),
        Err(Ok(Error::TollNotFound))
    );
}

#[test]
fn invalid_price_and_amount_rejected() {
    let (env, client, owner, asset) = setup();
    let endpoint_hash = BytesN::from_array(&env, &[4u8; 32]);
    let payer = Address::generate(&env);
    let tx = BytesN::from_array(&env, &[5u8; 32]);

    assert_eq!(
        client.try_register_toll(&owner, &endpoint_hash, &0, &asset),
        Err(Ok(Error::InvalidPrice))
    );
    assert_eq!(
        client.try_register_toll(&owner, &endpoint_hash, &-100, &asset),
        Err(Ok(Error::InvalidPrice))
    );
    assert_eq!(client.toll_count(), 0);

    let id = client.register_toll(&owner, &endpoint_hash, &100, &asset);
    assert_eq!(
        client.try_record_receipt(&id, &payer, &0, &tx),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        client.try_record_receipt(&id, &payer, &-1, &tx),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(client.receipt_count(&id), 0);
    assert_eq!(client.total_earned(&id), 0);
}

#[test]
fn unauthorized_receipt_rejected() {
    let (env, client, owner, asset) = setup();
    let endpoint_hash = BytesN::from_array(&env, &[6u8; 32]);
    let payer = Address::generate(&env);
    let tx = BytesN::from_array(&env, &[8u8; 32]);
    let id = client.register_toll(&owner, &endpoint_hash, &100, &asset);

    // Drop all mocked authorisations: the toll owner's auth is now missing,
    // so record_receipt must fail.
    env.set_auths(&[]);
    assert!(client.try_record_receipt(&id, &payer, &100, &tx).is_err());

    // Registering for someone else without their auth must also fail.
    assert!(client
        .try_register_toll(&owner, &endpoint_hash, &100, &asset)
        .is_err());
}
