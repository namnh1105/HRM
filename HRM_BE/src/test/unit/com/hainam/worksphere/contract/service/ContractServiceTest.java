package com.hainam.worksphere.contract.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.contract.domain.ContractStatus;
import com.hainam.worksphere.contract.domain.ContractType;
import com.hainam.worksphere.contract.dto.request.CreateContractRequest;
import com.hainam.worksphere.contract.dto.request.UpdateContractRequest;
import com.hainam.worksphere.contract.dto.response.ContractResponse;
import com.hainam.worksphere.contract.mapper.ContractMapper;
import com.hainam.worksphere.contract.repository.ContractRepository;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import com.hainam.worksphere.shared.exception.ContractNotFoundException;
import com.hainam.worksphere.shared.exception.EmployeeNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.shared.service.CloudinaryService;
import org.springframework.web.multipart.MultipartFile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("ContractService Tests")
class ContractServiceTest extends BaseUnitTest {

    @Mock
    private ContractRepository contractRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private ContractMapper contractMapper;

    @Mock
    private CloudinaryService cloudinaryService;

    @InjectMocks
    private ContractService contractService;

    private Employee testEmployee;
    private Contract testContract;
    private ContractResponse testContractResponse;
    private UUID createdBy;

    @BeforeEach
    void setUp() {
        testEmployee = TestFixtures.createTestEmployee();
        testContract = TestFixtures.createTestContract();
        testContract.setId(UUID.randomUUID());
        testContract.setEmployee(testEmployee);
        createdBy = UUID.randomUUID();

        testContractResponse = ContractResponse.builder()
                .id(testContract.getId())
                .employeeId(testEmployee.getId())
                .employeeName(testEmployee.getFullName())
                .employeeCode(testEmployee.getEmployeeCode())
                .contractType(testContract.getContractType().name())
                .startDate(testContract.getStartDate())
                .baseSalary(testContract.getBaseSalary())
                .salaryCoefficient(testContract.getSalaryCoefficient())
                .status(testContract.getStatus().name())
                .build();
    }

    @Test
    @DisplayName("Should get contract by ID successfully")
    void shouldGetContractByIdSuccessfully() {
        // Given
        UUID contractId = testContract.getId();
        when(contractRepository.findActiveById(contractId)).thenReturn(Optional.of(testContract));
        when(contractMapper.toContractResponse(testContract)).thenReturn(testContractResponse);

        // When
        ContractResponse result = contractService.getContractById(contractId);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getId()).isEqualTo(contractId),
            () -> verify(contractRepository).findActiveById(contractId),
            () -> verify(contractMapper).toContractResponse(testContract)
        );
    }

    @Test
    @DisplayName("Should throw ContractNotFoundException when contract not found")
    void shouldThrowContractNotFoundExceptionWhenNotFound() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(contractRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> contractService.getContractById(nonExistentId))
                .isInstanceOf(ContractNotFoundException.class);

        verify(contractRepository).findActiveById(nonExistentId);
        verifyNoInteractions(contractMapper);
    }

    @Test
    @DisplayName("Should create contract successfully")
    void shouldCreateContractSuccessfully() {
        // Given
        CreateContractRequest request = CreateContractRequest.builder()
                .employeeId(testEmployee.getId())
                .contractType(ContractType.INDEFINITE_TERM)
                .startDate(LocalDate.of(2025, 1, 1))
                .endDate(LocalDate.of(2026, 1, 1))
                .signingDate(LocalDate.of(2024, 12, 25))
                .baseSalary(18000000.0)
                .salaryCoefficient(1.2)
                .note("New contract")
                .attachmentUrl("https://example.com/contract.pdf")
                .build();
        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(cloudinaryService.upload(null, "contracts")).thenReturn(null);
        when(contractRepository.save(any(Contract.class))).thenAnswer(invocation -> {
            Contract saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(contractMapper.toContractResponse(any(Contract.class))).thenReturn(testContractResponse);

        // When
        ContractResponse result = contractService.createContract(request, null, createdBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(employeeRepository).findActiveById(testEmployee.getId()),
            () -> verify(contractRepository).save(any(Contract.class)),
            () -> verify(contractMapper).toContractResponse(any(Contract.class))
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when end date is before start date")
    void shouldThrowValidationExceptionWhenEndDateBeforeStartDate() {
        // Given
        CreateContractRequest request = CreateContractRequest.builder()
                .employeeId(testEmployee.getId())
                .contractType(ContractType.INDEFINITE_TERM)
                .startDate(LocalDate.of(2025, 6, 1))
                .endDate(LocalDate.of(2025, 1, 1))
                .baseSalary(15000000.0)
                .build();
        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));

        // When & Then
        assertThatThrownBy(() -> contractService.createContract(request, null, createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("End date must not be before start date");

        verify(contractRepository, never()).save(any(Contract.class));
    }

    @Test
    @DisplayName("Should get contracts by employee ID successfully")
    void shouldGetContractsByEmployeeIdSuccessfully() {
        // Given
        UUID employeeId = testEmployee.getId();
        List<Contract> contracts = Arrays.asList(testContract);
        Pageable pageable = PageRequest.of(0, 10);
        Page<Contract> contractPage = new PageImpl<>(contracts, pageable, contracts.size());

        when(contractRepository.findActiveByEmployeeId(employeeId, pageable)).thenReturn(contractPage);
        when(contractMapper.toContractResponse(any(Contract.class))).thenReturn(testContractResponse);

        // When
        Page<ContractResponse> result = contractService.getByEmployeeId(employeeId, pageable);

        // Then
        assertAll(
            () -> assertThat(result.getContent()).hasSize(1),
            () -> verify(contractRepository).findActiveByEmployeeId(employeeId, pageable),
            () -> verify(contractMapper).toContractResponse(testContract)
        );
    }

    @Test
    @DisplayName("Should update contract successfully")
    void shouldUpdateContractSuccessfully() {
        // Given
        UUID contractId = testContract.getId();
        UUID updatedBy = UUID.randomUUID();
        UpdateContractRequest request = UpdateContractRequest.builder()
                .baseSalary(20000000.0)
                .salaryCoefficient(1.5)
                .note("Updated contract")
                .build();

        when(contractRepository.findActiveById(contractId)).thenReturn(Optional.of(testContract));
        when(contractRepository.save(any(Contract.class))).thenReturn(testContract);
        when(contractMapper.toContractResponse(testContract)).thenReturn(testContractResponse);

        // When
        ContractResponse result = contractService.updateContract(contractId, request, null, updatedBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(contractRepository).findActiveById(contractId),
            () -> verify(contractRepository).save(any(Contract.class)),
            () -> verify(contractMapper).toContractResponse(testContract)
        );
    }

    @Test
    @DisplayName("Should soft delete contract successfully")
    void shouldSoftDeleteContractSuccessfully() {
        // Given
        UUID contractId = testContract.getId();
        UUID deletedBy = UUID.randomUUID();

        when(contractRepository.findActiveById(contractId)).thenReturn(Optional.of(testContract));
        when(contractRepository.save(any(Contract.class))).thenReturn(testContract);

        // When
        contractService.deleteContract(contractId, deletedBy);

        // Then
        verify(contractRepository).findActiveById(contractId);
        verify(contractRepository).save(argThat(contract ->
                contract.getIsDeleted()
                && contract.getDeletedAt() != null
                && contract.getDeletedBy().equals(deletedBy)
        ));
    }

    @Test
    @DisplayName("Should throw ContractNotFoundException when updating non-existent contract")
    void shouldThrowContractNotFoundExceptionWhenUpdatingNonExistentContract() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        UUID updatedBy = UUID.randomUUID();
        UpdateContractRequest request = UpdateContractRequest.builder()
                .baseSalary(20000000.0)
                .build();

        when(contractRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> contractService.updateContract(nonExistentId, request, null, updatedBy))
                .isInstanceOf(ContractNotFoundException.class);

        verify(contractRepository).findActiveById(nonExistentId);
        verify(contractRepository, never()).save(any(Contract.class));
    }

    @Test
    @DisplayName("Should throw ContractNotFoundException when deleting non-existent contract")
    void shouldThrowContractNotFoundExceptionWhenDeletingNonExistentContract() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        UUID deletedBy = UUID.randomUUID();

        when(contractRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> contractService.deleteContract(nonExistentId, deletedBy))
                .isInstanceOf(ContractNotFoundException.class);

        verify(contractRepository).findActiveById(nonExistentId);
        verify(contractRepository, never()).save(any(Contract.class));
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when creating contract for unknown employee")
    void shouldThrowEmployeeNotFoundWhenCreatingContract() {
        CreateContractRequest request = CreateContractRequest.builder()
                .employeeId(UUID.randomUUID())
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2025, 1, 1))
                .baseSalary(12000000.0)
                .build();
        when(employeeRepository.findActiveById(request.getEmployeeId())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> contractService.createContract(request, null, createdBy))
                .isInstanceOf(EmployeeNotFoundException.class);
        verifyNoInteractions(cloudinaryService);
    }

    @Test
    @DisplayName("Should apply default salaryCoefficient=1.0, allowance=0.0 and allow endDate == startDate")
    void shouldApplyDefaultsAndAllowEqualStartAndEndDateOnCreate() {
        LocalDate sameDate = LocalDate.of(2025, 5, 1);
        CreateContractRequest request = CreateContractRequest.builder()
                .employeeId(testEmployee.getId())
                .contractType(ContractType.MONTHLY)
                .startDate(sameDate)
                .endDate(sameDate)
                .baseSalary(10000000.0)
                .salaryCoefficient(null)
                .allowance(null)
                .build();

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(cloudinaryService.upload(null, "contracts")).thenReturn("https://cloud/default.pdf");
        when(contractRepository.save(any(Contract.class))).thenAnswer(inv -> inv.getArgument(0));
        when(contractMapper.toContractResponse(any(Contract.class))).thenReturn(testContractResponse);

        contractService.createContract(request, null, createdBy);

        verify(contractRepository).save(argThat(c ->
                Double.valueOf(1.0).equals(c.getSalaryCoefficient())
                && Double.valueOf(0.0).equals(c.getAllowance())
                && sameDate.equals(c.getEndDate())
                && "https://cloud/default.pdf".equals(c.getAttachmentUrl())
        ));
    }

    @Test
    @DisplayName("Should throw ValidationException on update when endDate is before contract startDate")
    void shouldThrowValidationExceptionOnUpdateWhenEndDateBeforeStartDate() {
        testContract.setStartDate(LocalDate.of(2025, 3, 1));
        UpdateContractRequest request = UpdateContractRequest.builder()
                .endDate(LocalDate.of(2025, 2, 28))
                .build();

        when(contractRepository.findActiveById(testContract.getId())).thenReturn(Optional.of(testContract));

        assertThatThrownBy(() -> contractService.updateContract(testContract.getId(), request, null, createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("End date must not be before start date");
        verify(contractRepository, never()).save(any());
    }

    @Test
    @DisplayName("Should update all fields and upload non-empty file overriding attachmentUrl")
    void shouldUpdateAllFieldsAndUploadFile() {
        testContract.setStartDate(LocalDate.of(2025, 1, 1));
        MultipartFile file = mock(MultipartFile.class);
        when(file.isEmpty()).thenReturn(false);
        when(cloudinaryService.upload(file, "contracts")).thenReturn("https://cloud/uploaded.pdf");

        UpdateContractRequest request = UpdateContractRequest.builder()
                .endDate(LocalDate.of(2025, 12, 31))
                .baseSalary(22000000.0)
                .salaryCoefficient(1.3)
                .allowance(1000000.0)
                .status(ContractStatus.EXPIRED)
                .note("Renewed")
                .attachmentUrl("https://old.url")
                .build();

        when(contractRepository.findActiveById(testContract.getId())).thenReturn(Optional.of(testContract));
        when(contractRepository.save(any(Contract.class))).thenAnswer(inv -> inv.getArgument(0));
        when(contractMapper.toContractResponse(any(Contract.class))).thenReturn(testContractResponse);

        contractService.updateContract(testContract.getId(), request, file, createdBy);

        assertAll(
            () -> assertThat(testContract.getEndDate()).isEqualTo(LocalDate.of(2025, 12, 31)),
            () -> assertThat(testContract.getAllowance()).isEqualTo(1000000.0),
            () -> assertThat(testContract.getStatus()).isEqualTo(ContractStatus.EXPIRED),
            () -> assertThat(testContract.getAttachmentUrl()).isEqualTo("https://cloud/uploaded.pdf"),
            () -> verify(cloudinaryService).upload(file, "contracts")
        );
    }

    @Test
    @DisplayName("Should skip Cloudinary upload on update when MultipartFile is empty")
    void shouldSkipUploadWhenMultipartFileEmptyOnUpdate() {
        MultipartFile emptyFile = mock(MultipartFile.class);
        when(emptyFile.isEmpty()).thenReturn(true);

        UpdateContractRequest request = UpdateContractRequest.builder().note("No upload").build();
        when(contractRepository.findActiveById(testContract.getId())).thenReturn(Optional.of(testContract));
        when(contractRepository.save(any(Contract.class))).thenAnswer(inv -> inv.getArgument(0));
        when(contractMapper.toContractResponse(any(Contract.class))).thenReturn(testContractResponse);

        contractService.updateContract(testContract.getId(), request, emptyFile, createdBy);

        verifyNoInteractions(cloudinaryService);
    }

    @Test
    @DisplayName("Should get all contracts, active contracts and contract statistics")
    void shouldGetAllActiveAndStats() {
        Pageable pageable = PageRequest.of(0, 10);
        Page<Contract> page = new PageImpl<>(List.of(testContract), pageable, 1);

        when(contractRepository.findAllActive(pageable)).thenReturn(page);
        when(contractRepository.findActiveByStatus(ContractStatus.ACTIVE, pageable)).thenReturn(page);
        when(contractMapper.toContractResponse(testContract)).thenReturn(testContractResponse);

        when(contractRepository.count()).thenReturn(20L);
        when(contractRepository.countByStatusAndIsDeletedFalse(ContractStatus.ACTIVE)).thenReturn(12L);
        when(contractRepository.countByStatusAndIsDeletedFalse(ContractStatus.EXPIRED)).thenReturn(3L);
        when(contractRepository.countByStatusAndIsDeletedFalse(ContractStatus.TERMINATED)).thenReturn(2L);
        when(contractRepository.countByIsDeletedTrue()).thenReturn(3L);

        ResourceStatsResponse stats = contractService.getContractStats();

        assertAll(
            () -> assertThat(contractService.getAllContracts(pageable).getContent()).hasSize(1),
            () -> assertThat(contractService.getActiveContracts(pageable).getContent()).hasSize(1),
            () -> assertThat(stats.getTotal()).isEqualTo(20L),
            () -> assertThat(stats.getActive()).isEqualTo(12L),
            () -> assertThat(stats.getInactive()).isEqualTo(5L),
            () -> assertThat(stats.getDeleted()).isEqualTo(3L)
        );
    }
}
