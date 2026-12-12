package com.hainam.worksphere.auth.repository;

import com.hainam.worksphere.auth.domain.RevokedAccessToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;

@Repository
public interface RevokedAccessTokenRepository extends JpaRepository<RevokedAccessToken, String> {

    void deleteByExpiresAtBefore(Instant now);
}
